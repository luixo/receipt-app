import { describe, expect } from "vitest";

import { createBotContext } from "~tests/backend/utils/context";
import { insertInferenceUsage, insertUser } from "~tests/backend/utils/data";
import { expectBotUnauthorizedError } from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { freezeTemporal } from "~tests/utils/temporal-freeze";
import { t } from "~web/handlers/trpc";

import { procedure } from "./get-usage";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("bot.getUsage", () => {
	describe("input verification", () => {
		expectBotUnauthorizedError((ctx) =>
			createCaller(ctx).procedure({ userId: crypto.randomUUID() }),
		);
	});

	describe("functionality", () => {
		test("returns the default balance before the first charge", async ({
			ctx,
		}) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			await expect(caller.procedure({ userId })).resolves.toStrictEqual({
				spent: 0,
				limit: 1.23456,
			});
		});

		test("uses the default allowance with no override", async ({ ctx }) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			const other = await insertUser(ctx);
			await insertInferenceUsage(ctx, { userId: other.id, spent: 2, limit: 3 });
			await insertInferenceUsage(ctx, { userId, spent: 0.00001 });
			await expect(caller.procedure({ userId })).resolves.toStrictEqual({
				spent: 0.00001,
				limit: 1.23456,
			});
		});

		test("keeps current usage and a zero override until UTC midnight", async ({
			ctx,
		}) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			await insertInferenceUsage(ctx, { userId, spent: 2, limit: 0 });
			freezeTemporal(Temporal.PlainDateTime.from("2020-01-31T23:59:59"));
			await expect(caller.procedure({ userId })).resolves.toStrictEqual({
				spent: 2,
				limit: 0,
			});
		});

		test("resets expired usage at exactly next month", async ({ ctx }) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			await insertInferenceUsage(ctx, { userId, spent: 2, limit: 3 });
			freezeTemporal(Temporal.PlainDateTime.from("2020-02-01T00:00:00"));
			const result = await caller.procedure({ userId });
			expect(result).toStrictEqual({ spent: 0, limit: 3 });
		});
	});
});
