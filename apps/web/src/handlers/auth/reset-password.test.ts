import { faker } from "@faker-js/faker";
import { describe, expect } from "vitest";

import {
	MAX_PASSWORD_LENGTH,
	MIN_PASSWORD_LENGTH,
} from "~app/utils/validation";
import { createContext } from "~tests/backend/utils/context";
import {
	assertDatabase,
	insertBotLink,
	insertResetPasswordIntention,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { getHash } from "~utils/server/crypto";
import { authProcedure, t } from "~web/handlers/trpc";

import { procedure } from "./reset-password";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("auth.resetPassword", () => {
	describe("input verification", () => {
		describe("token", () => {
			test("invalid", async ({ ctx }) => {
				const caller = createCaller(createContext(ctx));
				await expectTRPCError(
					() =>
						caller.procedure({
							token: "invalid-uuid",
							password: "a".repeat(MIN_PASSWORD_LENGTH),
						}),
					"BAD_REQUEST",
					`Zod error\n\nAt "token": Invalid UUID`,
				);
			});
		});

		describe("password", () => {
			test("minimal length", async ({ ctx }) => {
				const caller = createCaller(createContext(ctx));
				await expectTRPCError(
					() =>
						caller.procedure({
							token: faker.string.uuid(),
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
							token: faker.string.uuid(),
							password: "a".repeat(MAX_PASSWORD_LENGTH + 1),
						}),
					"BAD_REQUEST",
					`Zod error\n\nAt "password": Maximum length for password is ${MAX_PASSWORD_LENGTH}`,
				);
			});
		});

		test("no intention exists", async ({ ctx }) => {
			const caller = createCaller(createContext(ctx));
			const intentionToken = faker.string.uuid();
			await expectTRPCError(
				() =>
					caller.procedure({
						token: intentionToken,
						password: "a".repeat(MIN_PASSWORD_LENGTH),
					}),
				"NOT_FOUND",
				"Reset password intention does not exist or expired.",
			);
		});

		test("intention expires", async ({ ctx }) => {
			const { userId } = await insertUserWithSession(ctx);
			const { token } = await insertResetPasswordIntention(ctx, userId, {
				expiresTimestamp: Temporal.Now.zonedDateTimeISO().subtract({
					minutes: 1,
				}),
			});
			const caller = createCaller(createContext(ctx));
			await expectTRPCError(
				() =>
					caller.procedure({
						token,
						password: "a".repeat(MIN_PASSWORD_LENGTH),
					}),
				"NOT_FOUND",
				"Reset password intention does not exist or expired.",
			);
		});
	});

	describe("functionality", () => {
		test("only one reset succeeds and the previous session immediately stops working", async ({
			ctx,
		}) => {
			const { userId, sessionId } = await insertUserWithSession(ctx);
			const { token } = await insertResetPasswordIntention(ctx, userId);
			const checkSession = () =>
				t
					.createCallerFactory(
						t.router({ check: authProcedure.query(() => true) }),
					)(
						createContext(ctx, {
							reqHeaders: { cookie: `authToken=${sessionId}` },
						}),
					)
					.check();
			await expect(checkSession()).resolves.toBe(true);
			const reset = () =>
				createCaller(createContext(ctx)).procedure({
					token,
					password: "new-password",
				});
			const results = await Promise.allSettled([reset(), reset()]);
			expect(
				results.filter(({ status }) => status === "fulfilled"),
			).toHaveLength(1);
			expect(results.find(({ status }) => status === "rejected")).toMatchObject(
				{
					reason: { code: "NOT_FOUND" },
				},
			);
			await expectTRPCError(
				checkSession,
				"UNAUTHORIZED",
				"Session id mismatch",
			);
		});

		test("password reset", async ({ ctx }) => {
			const { userId } = await insertUserWithSession(ctx);
			// Verifying other users are not affected
			const { userId: otherUserId } = await insertUserWithSession(ctx);
			await insertBotLink(ctx, {
				userId: otherUserId,
				botType: "telegram",
				botIdentification: "2",
			});
			await insertBotLink(ctx, {
				userId,
				botType: "telegram",
				botIdentification: "1",
			});
			// Verifying other intentions are not affected
			await insertResetPasswordIntention(ctx, otherUserId);
			// Verifying other intentions of the same peer are removed
			await insertResetPasswordIntention(ctx, userId);
			await insertResetPasswordIntention(ctx, userId, {
				expiresTimestamp: Temporal.Now.zonedDateTimeISO().subtract({
					minutes: 1,
				}),
			});
			const { token } = await insertResetPasswordIntention(ctx, userId);
			const context = createContext(ctx);
			const caller = createCaller(context);
			const password = faker.internet.password();
			await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure({
					token,
					password,
				}),
			);
			const database = assertDatabase(ctx);
			const { passwordHash, passwordSalt } = await database
				.selectFrom("users")
				.where("id", "=", userId)
				.select(["passwordHash", "passwordSalt"])
				.executeTakeFirstOrThrow();
			await expect(getHash(password, passwordSalt)).resolves.toStrictEqual(
				passwordHash,
			);
			expect([...context.resHeaders.entries()]).toHaveLength(0);
		});
	});
});
