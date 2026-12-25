import { LiteRateLimiter } from "@tanstack/pacer-lite";
import { getRequestIP } from "@tanstack/react-start/server";
import { TRPCError, getTRPCErrorFromUnknown } from "@trpc/server";

import type { UnauthorizedContext } from "~web/handlers/context";
import { getRequestAuth } from "~web/handlers/trpc";
import { env } from "~web/utils/env";
import { BOT_AUTH_HEADER } from "~web/utils/server/bot";

const BURST_MS = 5000;
const credentialPaths = new Set([
	"auth.login",
	"auth.resetPassword",
	"resetPasswordIntentions.add",
]);

// shortcut: counters are process-local; use shared storage before running multiple web workers.
const limits = new Map<string, LiteRateLimiter<() => void>>();

const getWindow = (key: string, limit: number, window: number) => {
	const existing = limits.get(key);
	if (existing) {
		return existing;
	}
	// Select Bun's timer overload in the shared React Native typings.
	const schedule: (callback: () => void, delay: number) => Timer = setTimeout;
	const expiry = schedule(() => {
		limits.delete(key);
	}, window);
	const limiter = new LiteRateLimiter(
		() => {
			expiry.refresh();
		},
		{ limit, window, windowType: "sliding" },
	);
	limits.set(key, limiter);
	return limiter;
};

const getWindows = (key: string, burst: number, minute: number) => [
	getWindow(`burst:${key}`, burst, BURST_MS),
	getWindow(`minute:${key}`, minute, 60_000),
];

const getIp = () =>
	getRequestIP({ xForwardedFor: env.TRUST_PROXY }) ?? "unknown";

export const getRateLimitedContext = async (
	ctx: UnauthorizedContext,
	path = "api",
) => {
	// Keep authentication failures for protected procedures, but still allow public ones.
	const requestAuth = await getRequestAuth(ctx, path).catch(
		getTRPCErrorFromUnknown,
	);
	const botToken = ctx.reqHeaders.get(BOT_AUTH_HEADER);
	const windows = [];
	if (!(requestAuth instanceof TRPCError)) {
		windows.push(...getWindows(`user:${requestAuth.realAuth.userId}`, 30, 150));
	} else if (botToken && botToken === env.BOT_AUTH_TOKEN) {
		windows.push(getWindow("bot", 50, BURST_MS));
	} else {
		windows.push(...getWindows(`ip:${getIp()}`, 10, 30));
	}
	if (credentialPaths.has(path)) {
		windows.push(...getWindows(`credentials:${getIp()}`, 5, 10));
	}

	// Check every window before charging any of them.
	const wait = Math.max(
		0,
		...windows.map((limiter) => limiter.getMsUntilNextWindow()),
	);
	if (!wait) {
		for (const limiter of windows) {
			limiter.maybeExecute();
		}
	}
	return { ctx: { ...ctx, requestAuth }, retryAfter: Math.ceil(wait / 1000) };
};
