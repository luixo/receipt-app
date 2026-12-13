import { describe, expect } from "vitest";

import { createAuthContext } from "~tests/backend/utils/context";
import {
	insertBotLink,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import { expectUnauthorizedError } from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";

import { procedure } from "./get-bot-link";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("auth.getBotLink", () => {
	describe("input verification", () => {
		expectUnauthorizedError((ctx) => createCaller(ctx).procedure());
	});

	describe("functionality", () => {
		test("returns only this user's links, including an empty list", async ({
			ctx,
		}) => {
			const { userId, sessionId } = await insertUserWithSession(ctx);
			// Verify unrelated data doesn't affect the result.
			const other = await insertUserWithSession(ctx);
			await insertBotLink(ctx, {
				userId: other.userId,
				botType: "telegram",
				botIdentification: "1",
			});
			const caller = createCaller(createAuthContext(ctx, sessionId));
			await expect(caller.procedure()).resolves.toStrictEqual([]);

			const first = {
				userId,
				botType: "telegram",
				botIdentification: "20",
			} as const;
			const second = { ...first, botIdentification: "30" };
			await insertBotLink(ctx, second);
			await insertBotLink(ctx, first);
			await expect(caller.procedure()).resolves.toStrictEqual([first, second]);
		});
	});
});
