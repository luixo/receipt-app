import { describe, expect } from "vitest";

import type { SessionId } from "~db/ids";
import { createAuthContext } from "~tests/backend/utils/context";
import { insertUserWithSession } from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
	expectUnauthorizedError,
} from "~tests/backend/utils/expect";
import type { TestContext } from "~tests/backend/utils/test";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";

import { procedure } from "./link-bot";

const createCaller = t.createCallerFactory(t.router({ procedure }));

const linkTelegram = (ctx: TestContext, sessionId: SessionId, data: string) =>
	createCaller(createAuthContext(ctx, sessionId)).procedure({
		botAuth: { type: "telegram", data },
	});

const telegramUser = { id: 123_456_789, first_name: "Test" };
const initDataFields = {
	auth_date: "1577836800",
	signature: "test-signature",
};

// Signed with Vitest's test token at the fixture's frozen time (2020-01-01 UTC).
const russianInitData = new URLSearchParams({
	...initDataFields,
	user: JSON.stringify({ ...telegramUser, language_code: "ru" }),
	hash: "92faaa2faea0274e6849847909c69bfabd89117a3ee7d3f25404ef608d5667a9",
}).toString();
const initDataWithoutLanguage = new URLSearchParams({
	...initDataFields,
	user: JSON.stringify(telegramUser),
	hash: "4bfc8f0c9b2e69392b7d39d7fba1ef68df46ea583f668ad60c4deacc7038dec7",
}).toString();
const initDataWithoutUser = new URLSearchParams({
	...initDataFields,
	hash: "a823c41bc797bc604c9d9f2ec65337e8da2c9f04d24774c430259b1959c27325",
}).toString();

describe("auth.linkBot", () => {
	describe("input verification", () => {
		expectUnauthorizedError((ctx) =>
			createCaller(ctx).procedure({ botAuth: { type: "telegram", data: "" } }),
		);
	});
	describe("functionality", () => {
		test("invalid signature", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const caller = createCaller(createAuthContext(ctx, sessionId));
			const initData = new URLSearchParams(initDataWithoutLanguage);
			initData.set(
				"user",
				JSON.stringify({ ...telegramUser, id: 987_654_321 }),
			);
			await expectTRPCError(
				() =>
					caller.procedure({
						botAuth: { type: "telegram", data: initData.toString() },
					}),
				"UNAUTHORIZED",
				"Invalid Telegram data.",
			);
		});

		test("no Telegram user in verified data", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			await expectTRPCError(
				() =>
					createCaller(createAuthContext(ctx, sessionId)).procedure({
						botAuth: { type: "telegram", data: initDataWithoutUser },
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
			await expectDatabaseDiffSnapshot(
				ctx,
				() =>
					Promise.all([
						linkTelegram(ctx, first.sessionId, russianInitData),
						linkTelegram(ctx, first.sessionId, russianInitData),
					]),
				"linked",
			);
			await expectDatabaseDiffSnapshot(
				ctx,
				() => linkTelegram(ctx, second.sessionId, initDataWithoutLanguage),
				"transferred",
			);
		});

		test("notifies the bot on linking and transfer, once per owner", async ({
			ctx,
		}) => {
			const first = await insertUserWithSession(ctx);
			const second = await insertUserWithSession(ctx);
			await expectDatabaseDiffSnapshot(ctx, async () => {
				await Promise.all([
					linkTelegram(ctx, first.sessionId, russianInitData),
					linkTelegram(ctx, first.sessionId, russianInitData),
				]);
				await linkTelegram(ctx, second.sessionId, initDataWithoutLanguage);
			});
			expect(ctx.botOptions.getRequests()).toStrictEqual([
				{
					type: "mutation",
					path: "notifyUserLinked",
					input: { telegramUserId: telegramUser.id, languageCode: "ru" },
				},
				{
					type: "mutation",
					path: "notifyUserLinked",
					input: { telegramUserId: telegramUser.id, languageCode: undefined },
				},
			]);
		});

		test("keeps the link and logs a failed bot notification", async ({
			ctx,
		}) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			ctx.botOptions.setBroken(true);
			await expectDatabaseDiffSnapshot(ctx, () =>
				linkTelegram(ctx, sessionId, initDataWithoutLanguage),
			);
			expect(ctx.logger.getMessages()).toContainEqual([
				"Failed to notify bot of account link",
				{ userId },
			]);
		});
	});
});
