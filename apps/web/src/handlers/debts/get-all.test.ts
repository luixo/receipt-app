import { faker } from "@faker-js/faker";
import { fromEntries } from "remeda";
import { describe, expect } from "vitest";

import type { CurrencyCode } from "~app/utils/currency";
import { createAuthContext } from "~tests/backend/utils/context";
import {
	insertDebt,
	insertPeer,
	insertUser,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import { expectUnauthorizedError } from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { MAX_BIGINT } from "~utils/bigint";
import { t } from "~web/handlers/trpc";
import { getRandomCurrencyCode } from "~web/handlers/utils.test";

import { procedure } from "./get-all";

const getAmount = () =>
	BigInt(faker.finance.amount().replace(".", "")) *
	(faker.datatype.boolean() ? 1n : -1n);

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("debts.getAll", () => {
	describe("input verification", () => {
		expectUnauthorizedError((context) => createCaller(context).procedure());
	});

	describe("functionality", () => {
		test("aggregate amounts can exceed the range of one debt", async ({
			ctx,
		}) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id } = await insertPeer(ctx, userId);
			const currencyCode = getRandomCurrencyCode();
			for (const amount of [MAX_BIGINT, 2n]) {
				await insertDebt(ctx, userId, id, { currencyCode, amount });
			}
			const caller = createCaller(createAuthContext(ctx, sessionId));
			await expect(caller.procedure()).resolves.toStrictEqual({
				items: [{ currencyCode, sum: MAX_BIGINT + 2n }],
			});
		});

		test("empty list", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);

			// Verify other users' debts don't affect the result
			const { id: foreignUserId } = await insertUser(ctx);
			const { id: foreignPeerId } = await insertPeer(ctx, foreignUserId);
			await insertDebt(ctx, foreignUserId, foreignPeerId);

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const result = await caller.procedure();
			expect(result).toStrictEqual<typeof result>({ items: [] });
		});

		test("multiple currency & peers debts", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: firstPeerId } = await insertPeer(ctx, userId);
			const { id: secondPeerId } = await insertPeer(ctx, userId);

			const firstPeerDebts = [
				{ currencyCode: "USD", amount: getAmount() },
				{ currencyCode: "USD", amount: getAmount() },
				{ currencyCode: "EUR", amount: getAmount() },
				{ currencyCode: "GBP", amount: getAmount() },
			];
			const secondPeerDebts = [
				{ currencyCode: "USD", amount: getAmount() },
				{ currencyCode: "EUR", amount: getAmount() },
				{ currencyCode: "EUR", amount: getAmount() },
			];
			await Promise.all([
				Promise.all(
					firstPeerDebts.map((debt) =>
						insertDebt(ctx, userId, firstPeerId, debt),
					),
				),
				Promise.all(
					secondPeerDebts.map((debt) =>
						insertDebt(ctx, userId, secondPeerId, debt),
					),
				),
			]);

			// Verify other users' debts don't affect the result
			const { id: foreignUserId } = await insertUser(ctx);
			const { id: foreignPeerId } = await insertPeer(ctx, foreignUserId);
			await insertDebt(ctx, foreignUserId, foreignPeerId, {
				currencyCode: "USD",
				amount: getAmount(),
			});

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const result = await caller.procedure();

			const resultEntries = fromEntries(
				result.items.map(({ currencyCode, sum }) => [currencyCode, sum]),
			);

			const expectedDebts = [...firstPeerDebts, ...secondPeerDebts].reduce<
				Record<CurrencyCode, bigint>
			>(
				(acc, { currencyCode, amount }) => ({
					...acc,
					[currencyCode]: (acc[currencyCode] ?? 0n) + amount,
				}),
				{},
			);

			expect(resultEntries).toStrictEqual<typeof resultEntries>(expectedDebts);
		});

		test("zero sum", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: peerId } = await insertPeer(ctx, userId);

			const amount = getAmount();
			await insertDebt(ctx, userId, peerId, {
				currencyCode: "USD",
				amount,
			});
			await insertDebt(ctx, userId, peerId, {
				currencyCode: "USD",
				amount: -amount,
			});

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const result = await caller.procedure();
			expect(result).toStrictEqual<typeof result>({
				items: [
					{
						currencyCode: "USD",
						sum: 0n,
					},
				],
			});
		});

		test("negative sum", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: peerId } = await insertPeer(ctx, userId);

			const amount = getAmount();
			await insertDebt(ctx, userId, peerId, {
				currencyCode: "USD",
				amount,
			});
			await insertDebt(ctx, userId, peerId, {
				currencyCode: "USD",
				amount: -2n * amount,
			});

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const result = await caller.procedure();
			expect(result).toStrictEqual<typeof result>({
				items: [
					{
						currencyCode: "USD",
						sum: -amount,
					},
				],
			});
		});

		test("sums are parsed on DB side", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: peerId } = await insertPeer(ctx, userId);

			await insertDebt(ctx, userId, peerId, {
				currencyCode: "USD",
				amount: 10n,
			});
			await insertDebt(ctx, userId, peerId, {
				currencyCode: "USD",
				amount: 20n,
			});

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const result = await caller.procedure();
			expect(result).toStrictEqual<typeof result>({
				items: [
					{
						currencyCode: "USD",
						sum: 30n,
					},
				],
			});
		});
	});
});
