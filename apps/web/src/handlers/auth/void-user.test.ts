import { faker } from "@faker-js/faker";
import assert from "node:assert";
import { describe, expect } from "vitest";

import { createContext } from "~tests/backend/utils/context";
import {
	insertDebt,
	insertPeer,
	insertReceipt,
	insertReceiptItem,
	insertResetPasswordIntention,
	insertUser,
	insertUserSettings,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { getSessionCheck } from "~web/handlers/session/utils.test";
import { t } from "~web/handlers/trpc";

import { procedure } from "./void-user";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("auth.voidUser", () => {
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
			// Verify that not every not verified user counts
			await insertUserWithSession(ctx);
			await insertUserWithSession(ctx, {
				user: { confirmation: {} },
			});
			await expectTRPCError(
				() => caller.procedure({ token: confirmationToken }),
				"NOT_FOUND",
				"There is no user with this confirmation token.",
			);
		});
	});

	describe("functionality", () => {
		test("user voided", async ({ ctx }) => {
			const {
				sessionId,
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
			const checkSession = getSessionCheck(ctx, sessionId);
			await checkSession();
			assert.ok(
				confirmationToken,
				"Confirmation token should exist on creation of test user",
			);
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure({ token: confirmationToken }),
			);
			expect(result).toStrictEqual<typeof result>({ email });
			await expectTRPCError(
				checkSession,
				"UNAUTHORIZED",
				"Session id mismatch",
			);
		});

		test("user details are removed", async ({ ctx }) => {
			const user = await insertUser(ctx, { confirmation: {} });
			const other = await insertUser(ctx);
			await insertPeer(ctx, user.id);
			await insertPeer(ctx, other.id);
			await insertDebt(ctx, user.id, other.peerId);
			await insertDebt(ctx, other.id, user.peerId);
			const receipt = await insertReceipt(ctx, user.id);
			await insertReceiptItem(ctx, receipt.id);
			const otherReceipt = await insertReceipt(ctx, other.id);
			await insertReceiptItem(ctx, otherReceipt.id);
			await insertPeer(ctx, user.id, { connectedUserId: other.id });
			await insertUserSettings(ctx, user.id, { manualAcceptDebts: true });
			await insertUserSettings(ctx, other.id, { manualAcceptDebts: true });
			await insertResetPasswordIntention(ctx, user.id);
			await insertResetPasswordIntention(ctx, other.id);
			const { confirmationToken: token } = user;
			assert.ok(token);
			const caller = createCaller(createContext(ctx));
			await expectDatabaseDiffSnapshot(ctx, () => caller.procedure({ token }));
		});
	});
});
