import { faker } from "@faker-js/faker";
import { assert, describe, expect } from "vitest";

import {
	MAX_PASSWORD_LENGTH,
	MIN_PASSWORD_LENGTH,
} from "~app/utils/validation";
import { createContext } from "~tests/backend/utils/context";
import { insertUserWithSession } from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";

import { procedure } from "./login";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("auth.login", () => {
	describe("input verification", () => {
		describe("email", () => {
			test("invalid", async ({ ctx }) => {
				const caller = createCaller(createContext(ctx));
				await expectTRPCError(
					() =>
						caller.procedure({
							email: "invalid@@mail.org",
							password: "a".repeat(MIN_PASSWORD_LENGTH),
						}),
					"BAD_REQUEST",
					`Zod error\n\nAt "email": Invalid email address`,
				);
			});
		});

		describe("password", () => {
			test("minimal length", async ({ ctx }) => {
				const caller = createCaller(createContext(ctx));
				await expectTRPCError(
					() =>
						caller.procedure({
							email: "valid@mail.org",
							password: "a".repeat(MIN_PASSWORD_LENGTH - 1),
						}),
					"BAD_REQUEST",
					`Zod error\n\nAt "password": Minimal length for password is ${MIN_PASSWORD_LENGTH}`,
				);
			});

			test("maximum length", async ({ ctx }) => {
				const caller = createCaller(createContext(ctx));
				await expectTRPCError(
					() =>
						caller.procedure({
							email: "valid@mail.org",
							password: "a".repeat(MAX_PASSWORD_LENGTH + 1),
						}),
					"BAD_REQUEST",
					`Zod error\n\nAt "password": Maximum length for password is ${MAX_PASSWORD_LENGTH}`,
				);
			});
		});

		test("account not found", async ({ ctx }) => {
			const caller = createCaller(createContext(ctx));
			const email = faker.internet.email();
			await expectTRPCError(
				() =>
					caller.procedure({
						email,
						password: "a".repeat(MIN_PASSWORD_LENGTH),
					}),
				"UNAUTHORIZED",
				`Authentication of account "${email}" failed: account not found.`,
			);
		});

		test("authentication failed", async ({ ctx }) => {
			const {
				user: { email, password },
			} = await insertUserWithSession(ctx);
			const caller = createCaller(createContext(ctx));
			await expectTRPCError(
				() =>
					caller.procedure({
						email,
						password: `${password}_fail`,
					}),
				"UNAUTHORIZED",
				`Authentication of account "${email}" failed: password is wrong.`,
			);
		});
	});

	describe("functionality", () => {
		test("login successful", async ({ ctx }) => {
			const {
				userId,
				user: { email, password, avatarTimestamp },
				name,
			} = await insertUserWithSession(ctx);
			const context = createContext(ctx);
			const caller = createCaller(context);
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure({ email, password }),
			);
			expect(result).toStrictEqual<typeof result>({
				user: {
					id: userId,
					verified: true,
					avatarUrl: `https://fake-endpoint.org/test-bucket/avatars/${userId}.png?lastModified=${avatarTimestamp?.epochMilliseconds}`,
					role: undefined,
				},
				peer: { name },
			});
			const responseHeaders = [...context.resHeaders.entries()];
			const setCookieTuple = responseHeaders.find(
				([key]) => key === "set-cookie",
			);
			assert(
				setCookieTuple,
				"Header 'set-cookie' has to be set in the response",
			);
			const tokenMatch = /authToken=(?<token>[^;]+)/.exec(setCookieTuple[1]);
			assert(tokenMatch, "Cookie 'authToken' should be present");
			const [, token] = tokenMatch;
			expect(responseHeaders).toStrictEqual<typeof responseHeaders>([
				[
					"set-cookie",
					`authToken=${token}; Path=/; Expires=Fri, 31 Jan 2020 00:00:00 GMT; HttpOnly; Secure; SameSite=Strict`,
				],
			]);
		});

		test("login successful - unverified peer", async ({ ctx }) => {
			const {
				userId,
				user: { email, password },
				name,
			} = await insertUserWithSession(ctx, {
				user: { confirmation: {}, avatarTimestamp: null },
			});
			const context = createContext(ctx);
			const caller = createCaller(context);
			const result = await caller.procedure({ email, password });
			expect(result).toStrictEqual<typeof result>({
				user: {
					id: userId,
					verified: false,
					avatarUrl: undefined,
					role: undefined,
				},
				peer: { name },
			});
		});

		test("login successful - with different casing", async ({ ctx }) => {
			const {
				user: { email, password },
			} = await insertUserWithSession(ctx);
			const context = createContext(ctx);
			const caller = createCaller(context);
			await caller.procedure({ email: email.toUpperCase(), password });
		});
	});
});
