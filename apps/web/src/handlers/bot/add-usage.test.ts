import { describe, expect } from "vitest";

import { createBotContext } from "~tests/backend/utils/context";
import { insertInferenceUsage, insertUser } from "~tests/backend/utils/data";
import {
	expectBotUnauthorizedError,
	expectDatabaseDiffSnapshot,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { freezeTemporal } from "~tests/utils/temporal-freeze";
import { t } from "~web/handlers/trpc";

import { procedure } from "./add-usage";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("bot.addUsage", () => {
	describe("input verification", () => {
		expectBotUnauthorizedError((ctx) =>
			createCaller(ctx).procedure({
				userId: crypto.randomUUID(),
				batchId: crypto.randomUUID(),
				delta: 1,
			}),
		);
	});

	describe("functionality", () => {
		test("inserts the first usage at five decimal places", async ({ ctx }) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure({
					userId,
					batchId: ctx.getTestUuid(),
					delta: 0.00001,
				}),
			);
			expect(result).toStrictEqual({ spent: 0.00001, limit: 1.23456 });
		});

		test("adds a smaller delta and preserves the zero override", async ({
			ctx,
		}) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			await insertInferenceUsage(ctx, { userId, spent: 0.1, limit: 0 });
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure({
					userId,
					batchId: ctx.getTestUuid(),
					delta: 0.02345,
				}),
			);
			expect(result).toStrictEqual({ spent: 0.12345, limit: 0 });
		});

		test("counts concurrent equal charges without losing an update", async ({
			ctx,
		}) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			await insertInferenceUsage(ctx, { userId, spent: 0.1 });
			const add = () =>
				caller.procedure({ userId, batchId: ctx.getTestUuid(), delta: 0.05 });
			const results = await expectDatabaseDiffSnapshot(ctx, async () => {
				const concurrent = await Promise.all([add(), add()]);
				// Give the snapshot a deterministic lastBatchId regardless of write order.
				return [...concurrent, await add()];
			});
			expect(
				results.map(({ spent }) => spent).toSorted((a, b) => a - b),
			).toStrictEqual([0.15, 0.2, 0.25]);
		});

		test("counts concurrent retries of the latest batch once", async ({
			ctx,
		}) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			const batch = { userId, batchId: ctx.getTestUuid(), delta: 0.1 };
			const retry = () => caller.procedure(batch);
			const results = await expectDatabaseDiffSnapshot(ctx, () =>
				Promise.all([retry(), retry()]),
			);
			expect(results.map(({ spent }) => spent)).toStrictEqual([0.1, 0.1]);
		});

		test("resets timestamp and spend at new month", async ({ ctx }) => {
			const caller = createCaller(createBotContext(ctx));
			const { id: userId } = await insertUser(ctx);
			await insertInferenceUsage(ctx, { userId, spent: 0.1, limit: 2 });
			freezeTemporal(Temporal.PlainDateTime.from("2020-02-01T00:00:00"));
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure({ userId, batchId: ctx.getTestUuid(), delta: 0.05 }),
			);
			expect(result).toStrictEqual({ spent: 0.05, limit: 2 });
		});
	});
});
