import { describe, expect } from "vitest";

import { createAuthContext } from "~tests/backend/utils/context";
import {
	assertDatabase,
	insertConnectedPeers,
	insertDebt,
	insertPeer,
	insertUser,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
	expectUnauthorizedError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";

import { procedure } from "./add-group";
import { getValidDebt } from "./utils.test";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("debts.addGroup", () => {
	describe("input verification", () => {
		expectUnauthorizedError((context) =>
			createCaller(context).procedure({ operationId: "", debts: [] }),
		);

		test("an invalid peer rejects the whole transfer and releases its operation ID", async ({
			ctx,
		}) => {
			const { userId, sessionId } = await insertUserWithSession(ctx);
			const from = await insertPeer(ctx, userId);
			const missing = ctx.getTestUuid();
			const caller = createCaller(createAuthContext(ctx, sessionId));
			await expectTRPCError(
				() =>
					caller.procedure({
						operationId: ctx.getTestUuid(),
						debts: [
							{ ...getValidDebt(from.id), currencyCode: "USD", amount: -12 },
							{ ...getValidDebt(missing), currencyCode: "USD", amount: 12 },
						],
					}),
				"NOT_FOUND",
				`Peer "${missing}" does not exist.`,
			);
			const db = assertDatabase(ctx);
			await expect(
				db.selectFrom("debts").select("id").execute(),
			).resolves.toStrictEqual([]);
			await expect(
				db.selectFrom("debtOperations").select("id").execute(),
			).resolves.toStrictEqual([]);
		});
	});
	describe("functionality", () => {
		test("concurrent retries create one transfer and cannot change its legs", async ({
			ctx,
		}) => {
			const { userId, sessionId } = await insertUserWithSession(ctx);
			const other = await insertUser(ctx);
			const [from] = await insertConnectedPeers(ctx, [userId, other.id]);
			const to = await insertPeer(ctx, userId);
			const input = {
				operationId: ctx.getTestUuid(),
				debts: [
					{ ...getValidDebt(from.id), currencyCode: "USD", amount: -12 },
					{ ...getValidDebt(to.id), currencyCode: "USD", amount: 12 },
				],
			};
			const submit = () =>
				createCaller(createAuthContext(ctx, sessionId)).procedure(input);
			await expectDatabaseDiffSnapshot(ctx, () =>
				Promise.all([submit(), submit()]),
			);
			input.debts.reverse();
			await expectTRPCError(
				submit,
				"CONFLICT",
				"This operation ID was already used for a different debt group.",
			);
		});
		test("a late failure rolls back all legs, mirrors and the retry marker", async ({
			ctx,
		}) => {
			const { userId, sessionId } = await insertUserWithSession(ctx);
			const other = await insertUser(ctx);
			const [peer] = await insertConnectedPeers(ctx, [userId, other.id]);
			const existing = await insertDebt(ctx, userId, peer.id);
			const input = {
				operationId: ctx.getTestUuid(),
				debts: [
					{ ...getValidDebt(peer.id), currencyCode: "USD", amount: -10 },
					{ ...getValidDebt(peer.id), currencyCode: "EUR", amount: 9 },
				],
			};
			const ids = [ctx.getTestUuid(), existing.id];
			const caller = createCaller({
				...createAuthContext(ctx, sessionId),
				getUuid: () => ids.shift() ?? ctx.getUuid(),
			});
			await expect(caller.procedure(input)).rejects.toThrow(/duplicate key/);
			const db = assertDatabase(ctx);
			await expect(
				db.selectFrom("debts").select("id").execute(),
			).resolves.toStrictEqual([{ id: existing.id }]);
			await expect(
				db.selectFrom("debtOperations").select("id").execute(),
			).resolves.toStrictEqual([]);
			await expectDatabaseDiffSnapshot(ctx, () => caller.procedure(input));
		});
	});
});
