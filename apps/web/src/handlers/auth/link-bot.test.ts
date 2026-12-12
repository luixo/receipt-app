import * as crypto from "node:crypto";
import { entries } from "remeda";
import { describe, vi } from "vitest";

import { createAuthContext } from "~tests/backend/utils/context";
import { insertUserWithSession } from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
	expectUnauthorizedError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";
import { env } from "~web/utils/env";

const { TEST_BOT_TOKEN } = vi.hoisted(() => ({
	TEST_BOT_TOKEN: "test-bot-token",
}));

vi.mock(import("~web/utils/env"), async (importOriginal) => {
	const original = await importOriginal();
	return {
		...original,
		env: { ...original.env, TELEGRAM_BOT_TOKEN: TEST_BOT_TOKEN },
	};
});

const { procedure } = await import("./link-bot");

const createCaller = t.createCallerFactory(t.router({ procedure }));

const buildInitData = (
	fields: Record<string, string>,
	{ botToken = TEST_BOT_TOKEN }: { botToken?: string } = {},
) => {
	const dataCheckString = entries(fields)
		.toSorted(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join("\n");
	const secretKey = crypto
		.createHmac("sha256", "WebAppData")
		.update(botToken)
		.digest();
	const hash = crypto
		.createHmac("sha256", secretKey)
		.update(dataCheckString)
		.digest("hex");
	return new URLSearchParams({ ...fields, hash }).toString();
};

const validFields = () => ({
	auth_date: String(
		Math.floor(
			Temporal.Now.zonedDateTimeISO().toInstant().epochMilliseconds / 1000,
		),
	),
	signature: "test-signature",
	user: JSON.stringify({ id: 123_456_789, first_name: "Test" }),
});

describe("auth.linkBot", () => {
	describe("input verification", () => {
		expectUnauthorizedError((ctx) =>
			createCaller(ctx).procedure({ botAuth: { type: "telegram", data: "" } }),
		);
	});
	describe("functionality", () => {
		test("bot token not configured", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const caller = createCaller(createAuthContext(ctx, sessionId));
			const mutableEnv = env as { TELEGRAM_BOT_TOKEN?: string };
			mutableEnv.TELEGRAM_BOT_TOKEN = undefined;
			try {
				await expectTRPCError(
					() => caller.procedure({ botAuth: { type: "telegram", data: "" } }),
					"FORBIDDEN",
					"Bot linking is not configured.",
				);
			} finally {
				mutableEnv.TELEGRAM_BOT_TOKEN = TEST_BOT_TOKEN;
			}
		});

		test("invalid signature", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const caller = createCaller(createAuthContext(ctx, sessionId));
			const initData = buildInitData(validFields(), { botToken: "wrong" });
			await expectTRPCError(
				() =>
					caller.procedure({ botAuth: { type: "telegram", data: initData } }),
				"UNAUTHORIZED",
				"Invalid Telegram data.",
			);
		});

		test("no Telegram user in verified data", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const { signature, auth_date } = validFields();
			const data = buildInitData({ signature, auth_date });
			await expectTRPCError(
				() =>
					createCaller(createAuthContext(ctx, sessionId)).procedure({
						botAuth: { type: "telegram", data },
					}),
				"UNAUTHORIZED",
				"Telegram user not found.",
			);
		});

		test("retrying or transferring a link keeps one owner and leaves sessions intact", async ({
			ctx,
		}) => {
			const first = await insertUserWithSession(ctx);
			const second = await insertUserWithSession(ctx);
			const input = {
				botAuth: { type: "telegram", data: buildInitData(validFields()) },
			} as const;
			const link = (sessionId: typeof first.sessionId) =>
				createCaller(createAuthContext(ctx, sessionId)).procedure(input);
			await expectDatabaseDiffSnapshot(
				ctx,
				() => Promise.all([link(first.sessionId), link(first.sessionId)]),
				"linked",
			);
			await expectDatabaseDiffSnapshot(
				ctx,
				() => link(second.sessionId),
				"transferred",
			);
		});
	});
});
