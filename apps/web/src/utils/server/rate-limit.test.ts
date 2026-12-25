import { getRequestIP } from "@tanstack/react-start/server";
import { afterEach, describe, expect, vi } from "vitest";

import { PRETEND_USER_STORE_NAME } from "~app/utils/store/pretend-user";
import {
	createAuthContext,
	createBotContext,
	createContext,
} from "~tests/backend/utils/context";
import {
	insertBotLink,
	insertSession,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import { test } from "~tests/backend/utils/test";
import type { UnauthorizedContext } from "~web/handlers/context";
import { authProcedure, t } from "~web/handlers/trpc";
import { env } from "~web/utils/env";
import { getBotLinkHeaders } from "~web/utils/server/bot";

import { getRateLimitedContext } from "./rate-limit";

vi.mock(import("@tanstack/react-start/server"), () => ({
	getRequestIP: vi.fn<typeof getRequestIP>(),
}));

const take = async (ctx: UnauthorizedContext, path = "user.get") => {
	const { retryAfter } = await getRateLimitedContext(ctx, path);
	return retryAfter;
};

const burst = async (ctx: UnauthorizedContext, length: number) => {
	const waits = await Promise.all(Array.from({ length }, () => take(ctx)));
	expect(waits.every((wait) => wait === 0)).toBe(true);
};

describe("request limits", () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	test("sessions, impersonation and linked bot calls share the real user's burst", async ({
		ctx,
	}) => {
		const admin = await insertUserWithSession(ctx, { user: { role: "admin" } });
		const second = await insertSession(ctx, admin.userId);
		const other = await insertUserWithSession(ctx);
		const link = {
			userId: admin.userId,
			botType: "telegram",
			botIdentification: "7",
		} as const;
		await insertBotLink(ctx, link);

		const first = createAuthContext(ctx, admin.sessionId);
		await burst(first, 29);
		const last = await getRateLimitedContext(
			createAuthContext(ctx, second.id, {
				reqHeaders: {
					cookie: `${PRETEND_USER_STORE_NAME}=${JSON.stringify({ email: other.user.email })}`,
				},
			}),
			"user.get",
		);
		expect(last.retryAfter).toBe(0);
		const caller = t.createCallerFactory(
			t.router({ id: authProcedure.query(({ ctx: { auth } }) => auth.userId) }),
		)(last.ctx);
		await expect(caller.id()).resolves.toBe(other.userId);
		const bot = createBotContext(ctx, {
			reqHeaders: getBotLinkHeaders(env.BOT_AUTH_TOKEN, link),
		});
		await expect(take(bot)).resolves.toBe(5);
		await expect(take(first)).resolves.toBe(5);
		await expect(take(createAuthContext(ctx, other.sessionId))).resolves.toBe(
			0,
		);
	});

	test("the bot service has its own 50-request burst", async ({ ctx }) => {
		const service = createBotContext(ctx);
		await burst(service, 50);
		await expect(take(service, "bot.getUsage")).resolves.toBe(5);
	});

	test("five spaced bursts exhaust a user's 150 requests for the minute", async ({
		ctx,
	}) => {
		const { sessionId } = await insertUserWithSession(ctx);
		const user = createAuthContext(ctx, sessionId);
		const now = vi.spyOn(Date, "now");
		for (const time of [0, 5000, 10_000, 15_000, 20_000]) {
			now.mockReturnValue(time);
			await burst(user, 30);
		}
		await expect(take(user)).resolves.toBe(40);
	});

	test("guest rejections don't consume space in either sliding window", async ({
		ctx,
	}) => {
		vi.mocked(getRequestIP).mockReturnValue(undefined);
		vi.useFakeTimers();
		const guest = createContext(ctx);
		for (const wait of [5, 5, 50]) {
			await burst(guest, 10);
			await expect(take(guest)).resolves.toBe(wait);
			vi.advanceTimersByTime(5000);
		}
		await expect(take(guest)).resolves.toBe(45);
		vi.advanceTimersByTime(45_000);
		await burst(guest, 10);
		await expect(take(guest)).resolves.toBe(5);
		vi.advanceTimersByTime(60_001);
		await expect(take(guest)).resolves.toBe(0);
	});

	test("login and recovery share an additional IP allowance", async ({
		ctx,
	}) => {
		vi.mocked(getRequestIP).mockReturnValue("192.0.2.6");
		vi.useFakeTimers();
		const guest = createContext(ctx);
		for (const wait of [5, 55]) {
			for (const path of [
				"auth.login",
				"auth.resetPassword",
				"resetPasswordIntentions.add",
				"auth.login",
				"auth.login",
			]) {
				await expect(take(guest, path)).resolves.toBe(0);
			}
			await expect(take(guest, "auth.resetPassword")).resolves.toBe(wait);
			await burst(guest, 5);
			await expect(take(guest)).resolves.toBe(5);
			vi.advanceTimersByTime(5000);
		}
	});
});
