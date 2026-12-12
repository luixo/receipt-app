import { describe, expect } from "vitest";

import { createBotContext } from "~tests/backend/utils/context";
import { insertBotLink, insertUser } from "~tests/backend/utils/data";
import { expectBotUnauthorizedError } from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";

import { procedure } from "./get-authorization";

const createCaller = t.createCallerFactory(t.router({ procedure }));
const identity = { botType: "telegram", botIdentification: "1" } as const;

describe("bot.getAuthorization", () => {
	describe("input verification", () => {
		expectBotUnauthorizedError((context) =>
			createCaller(context).procedure(identity),
		);
	});

	describe("functionality", () => {
		test("no matching link", async ({ ctx }) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			await insertBotLink(ctx, { ...identity, userId, botIdentification: "2" });
			const result = await caller.procedure(identity);
			expect(result).toStrictEqual<typeof result>(undefined);
		});

		test("returns the link without a browser session", async ({ ctx }) => {
			const { id: userId } = await insertUser(ctx);
			await insertBotLink(ctx, { ...identity, userId });
			const caller = createCaller(createBotContext(ctx));
			const result = await caller.procedure(identity);
			expect(result).toStrictEqual<typeof result>({ ...identity, userId });
		});
	});
});
