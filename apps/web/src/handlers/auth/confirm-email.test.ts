import { faker } from "@faker-js/faker";
import assert from "node:assert";
import { describe, expect } from "vitest";

import { createContext } from "~tests/backend/utils/context";
import { insertUser, insertUserWithSession } from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";

import { procedure } from "./confirm-email";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("auth.confirmEmail", () => {
	describe("input verification", () => {
		describe("token", () => {
			test("invalid", async ({ ctx }) => {
				const caller = createCaller(createContext(ctx));
				await expectTRPCError(
					() => caller.procedure({ token: "invalid-uuid" }),
					"BAD_REQUEST",
					`Zod error\n\nAt "token": Invalid UUID`,
				);
			});
		});

		test("no confirmation token exists", async ({ ctx }) => {
			const caller = createCaller(createContext(ctx));
			const confirmationToken = faker.string.uuid();
			await insertUserWithSession(ctx);
			await expectTRPCError(
				() => caller.procedure({ token: confirmationToken }),
				"NOT_FOUND",
				"There is no account with this confirmation token.",
			);
		});
	});

	describe("functionality", () => {
		test("an old confirmation link cannot bypass a required reset", async ({
			ctx,
		}) => {
			const { confirmationToken } = await insertUser(ctx, {
				confirmation: {},
				resetRequired: true,
			});
			assert.ok(confirmationToken);
			const context = createContext(ctx);
			await expectTRPCError(
				() => createCaller(context).procedure({ token: confirmationToken }),
				"PRECONDITION_FAILED",
				"Request a password reset link on the login page before signing in.",
			);
			expect(context.resHeaders.has("set-cookie")).toBe(false);
		});

		test("account confirmed", async ({ ctx }) => {
			const {
				user: { confirmationToken, email },
			} = await insertUserWithSession(ctx, {
				user: { confirmation: {} },
			});
			// Verifying other users (both confirmed and not) are not affected
			await insertUserWithSession(ctx);
			await insertUserWithSession(ctx, {
				user: { confirmation: {} },
			});
			const context = createContext(ctx);
			const caller = createCaller(context);
			assert.ok(
				confirmationToken,
				"Confirmation token should exist on creation of test account",
			);
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure({ token: confirmationToken }),
			);
			expect(result).toStrictEqual<typeof result>({ email });
			const responseHeaders = [...context.resHeaders.entries()];
			const setCookieTuple = responseHeaders.find(
				([key]) => key === "set-cookie",
			);
			assert.ok(
				setCookieTuple,
				"Header 'set-cookie' has to be set in the response",
			);
			const tokenMatch = /authToken=(?<token>[^;]+)/.exec(setCookieTuple[1]);
			assert.ok(tokenMatch, "Cookie 'authToken' should be present");
			const [, token] = tokenMatch;
			expect(responseHeaders).toStrictEqual<typeof responseHeaders>([
				[
					"set-cookie",
					`authToken=${token}; Path=/; Expires=Fri, 31 Jan 2020 00:00:00 GMT; HttpOnly; Secure; SameSite=Strict`,
				],
			]);
		});
	});
});
