import { faker } from "@faker-js/faker";
import { TRPCError } from "@trpc/server";
import { doNothing } from "remeda";
import { describe, expect } from "vitest";

import { createAuthContext } from "~tests/backend/utils/context";
import {
	assertDatabase,
	insertConnectedPeers,
	insertDebt,
	insertPeer,
	insertReceipt,
	insertReceiptParticipant,
	insertUser,
	insertUserSettings,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectLocalTRPCError,
	expectTRPCError,
	expectUnauthorizedError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";
import { runInBand } from "~web/handlers/utils.test";
import { UUID_REGEX } from "~web/handlers/validation";

import { procedure } from "./add";
import {
	getValidDebt,
	verifyAmount,
	verifyCurrencyCode,
	verifyNote,
	verifyPeerId,
	verifyReceiptId,
	verifyTimestamp,
} from "./utils.test";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("debts.add", () => {
	describe("input verification", () => {
		expectUnauthorizedError((context) =>
			createCaller(context).procedure(getValidDebt()),
		);

		verifyAmount(
			(context, amount) =>
				createCaller(context).procedure({ ...getValidDebt(), amount }),
			"",
		);

		verifyNote(
			(context, note) =>
				createCaller(context).procedure({ ...getValidDebt(), note }),
			"",
		);

		verifyCurrencyCode(
			(context, currencyCode) =>
				createCaller(context).procedure({ ...getValidDebt(), currencyCode }),
			"",
		);

		verifyTimestamp(
			(context, timestamp) =>
				createCaller(context).procedure({ ...getValidDebt(), timestamp }),
			"",
		);

		verifyReceiptId(
			(context, receiptId) =>
				createCaller(context).procedure({ ...getValidDebt(), receiptId }),
			"",
		);

		verifyPeerId(
			(context, peerId) =>
				createCaller(context).procedure(getValidDebt(peerId)),
			"",
		);

		test("peer does not exist", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const caller = createCaller(createAuthContext(ctx, sessionId));
			const fakePeerId = faker.string.uuid();
			await expectTRPCError(
				() => caller.procedure(getValidDebt(fakePeerId)),
				"NOT_FOUND",
				`Peer "${fakePeerId}" does not exist.`,
			);
		});

		test("peer is not owned by an  user", async ({ ctx }) => {
			const { sessionId, userId, user } = await insertUserWithSession(ctx);
			await insertPeer(ctx, userId);

			const { id: foreignUserId } = await insertUser(ctx);
			const { id: foreignPeerId } = await insertPeer(ctx, foreignUserId);

			const caller = createCaller(createAuthContext(ctx, sessionId));
			await expectTRPCError(
				() => caller.procedure(getValidDebt(foreignPeerId)),
				"FORBIDDEN",
				`Peer "${foreignPeerId}" is not owned by "${user.email}".`,
			);
		});

		test("peer is ourselves", async ({ ctx }) => {
			const { sessionId, peerId } = await insertUserWithSession(ctx);

			const caller = createCaller(createAuthContext(ctx, sessionId));
			await expectTRPCError(
				() => caller.procedure(getValidDebt(peerId)),
				"FORBIDDEN",
				`Cannot add a debt for yourself.`,
			);
		});

		test("there is a receipt id debt with that peer", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: receiptId } = await insertReceipt(ctx, userId);
			const { id: peerId } = await insertPeer(ctx, userId);
			await insertReceiptParticipant(ctx, receiptId, peerId);
			await insertDebt(ctx, userId, peerId, { receiptId });

			const caller = createCaller(createAuthContext(ctx, sessionId));
			await expectTRPCError(
				() =>
					caller.procedure({
						...getValidDebt(peerId),
						receiptId,
					}),
				"FORBIDDEN",
				`There is already a debt for peer "${peerId}" in receipt "${receiptId}".`,
			);
		});

		test("mixed success and fail", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: peerId } = await insertPeer(ctx, userId);
			const fakePeerId = faker.string.uuid();

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const results = await expectDatabaseDiffSnapshot(ctx, () =>
				runInBand([
					() => caller.procedure(getValidDebt(peerId)),
					() =>
						caller.procedure(getValidDebt(fakePeerId)).catch((error) => error),
				]),
			);

			expect(results[0]).toStrictEqual<(typeof results)[0]>({
				id: results[0].id,
				updatedAt: Temporal.Now.zonedDateTimeISO(),
				reverseAccepted: undefined,
			});
			expect(results[1]).toBeInstanceOf(TRPCError);
		});
	});

	describe("functionality", () => {
		test("a failed local insert rolls back the entire batch, including new and updated mirrors", async ({
			ctx,
		}) => {
			const database = assertDatabase(ctx);
			const { userId, sessionId } = await insertUserWithSession(ctx);
			const other = await insertUser(ctx);
			const [peer, reversePeer] = await insertConnectedPeers(ctx, [
				userId,
				other.id,
			]);
			const local = await insertPeer(ctx, userId);
			const receipt = await insertReceipt(ctx, userId);
			const another = await insertReceipt(ctx, userId);
			await insertDebt(ctx, other.id, reversePeer.id, {
				receiptId: receipt.id,
			});
			const before = await database.selectFrom("debts").selectAll().execute();
			const caller = createCaller(createAuthContext(ctx, sessionId));
			const inputs = [
				{ ...getValidDebt(peer.id), receiptId: receipt.id },
				{ ...getValidDebt(peer.id), receiptId: another.id },
				// The local debt references a receipt that no longer exists.
				{ ...getValidDebt(local.id), receiptId: faker.string.uuid() },
			];
			await Promise.all(
				inputs.map((input) => caller.procedure(input).catch(doNothing())),
			);
			const after = database.selectFrom("debts").selectAll().execute();
			await expect(after).resolves.toStrictEqual(before);
		});

		test("debt is added - autogenerated timestamp", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: peerId } = await insertPeer(ctx, userId);

			// Verify unrelated data doesn't affect the result
			await insertPeer(ctx, userId);
			await insertUserSettings(ctx, userId, { manualAcceptDebts: true });
			const { id: foreignUserId } = await insertUser(ctx);
			await insertPeer(ctx, foreignUserId);

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure(getValidDebt(peerId)),
			);
			expect(result.id).toMatch(UUID_REGEX);
			expect(result).toStrictEqual<typeof result>({
				id: result.id,
				updatedAt: Temporal.Now.zonedDateTimeISO(),
				reverseAccepted: undefined,
			});
		});

		test("debt is added - peer-provided timestamp", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: peerId } = await insertPeer(ctx, userId);

			// Verify unrelated data doesn't affect the result
			await insertPeer(ctx, userId);
			await insertUserSettings(ctx, userId, { manualAcceptDebts: true });
			const { id: foreignUserId } = await insertUser(ctx);
			await insertPeer(ctx, foreignUserId);

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const result = await expectDatabaseDiffSnapshot(ctx, () =>
				caller.procedure({
					...getValidDebt(peerId),
					timestamp: Temporal.PlainDate.from("2021-01-01"),
				}),
			);
			expect(result.id).toMatch(UUID_REGEX);
			expect(result).toStrictEqual<typeof result>({
				id: result.id,
				updatedAt: Temporal.Now.zonedDateTimeISO(),
				reverseAccepted: undefined,
			});
		});

		describe("multiple debts", () => {
			test("some are auto-accepted by the counterparty", async ({ ctx }) => {
				const { sessionId, userId } = await insertUserWithSession(ctx);
				const { id: foreignUserId } = await insertUser(ctx);
				const { id: anotherForeignUserId } = await insertUser(ctx);
				const { id: nonAcceptingForeignUserId } = await insertUser(ctx, {
					settings: { manualAcceptDebts: true },
				});

				const [{ id: foreignPeerId }] = await insertConnectedPeers(ctx, [
					userId,
					foreignUserId,
				]);
				const [{ id: anotherForeignPeerId }] = await insertConnectedPeers(ctx, [
					userId,
					anotherForeignUserId,
				]);
				const [{ id: nonAcceptingPeerId }] = await insertConnectedPeers(ctx, [
					userId,
					nonAcceptingForeignUserId,
				]);
				const { id: receiptId } = await insertReceipt(ctx, userId);

				// Verify unrelated data doesn't affect the result
				await insertPeer(ctx, userId);
				await insertUserSettings(ctx, userId, {
					manualAcceptDebts: true,
				});
				await insertPeer(ctx, foreignUserId);
				await insertPeer(ctx, anotherForeignUserId);

				const caller = createCaller(createAuthContext(ctx, sessionId));
				const results = await expectDatabaseDiffSnapshot(ctx, () =>
					runInBand([
						() =>
							caller.procedure({ ...getValidDebt(foreignPeerId), receiptId }),
						() => caller.procedure(getValidDebt(foreignPeerId)),
						() => caller.procedure(getValidDebt(anotherForeignPeerId)),
						() => caller.procedure(getValidDebt(nonAcceptingPeerId)),
					]),
				);
				expect(results).toHaveLength(4);
				for (const { id } of results) {
					expect(id).toMatch(UUID_REGEX);
				}
				expect(results).toStrictEqual<typeof results>(
					results.map(({ id }, index) => ({
						id,
						updatedAt: Temporal.Now.zonedDateTimeISO(),
						// see Promise.all - accepting peers are 0, 1 and 2 indexes
						reverseAccepted: index <= 2,
					})) as typeof results,
				);
			});

			test("for the same auto-accepting  user", async ({ ctx }) => {
				const { sessionId, userId } = await insertUserWithSession(ctx);
				const { id: foreignUserId } = await insertUser(ctx);

				const [{ id: foreignPeerId }] = await insertConnectedPeers(ctx, [
					userId,
					foreignUserId,
				]);

				// Verify unrelated data doesn't affect the result
				await insertPeer(ctx, userId);
				await insertUserSettings(ctx, userId, {
					manualAcceptDebts: true,
				});
				await insertPeer(ctx, foreignUserId);

				const caller = createCaller(createAuthContext(ctx, sessionId));
				const results = await expectDatabaseDiffSnapshot(ctx, () =>
					runInBand([
						() => caller.procedure(getValidDebt(foreignPeerId)),
						() => caller.procedure(getValidDebt(foreignPeerId)),
						() => caller.procedure(getValidDebt(foreignPeerId)),
					]),
				);
				expect(results).toHaveLength(3);
				for (const { id } of results) {
					expect(id).toMatch(UUID_REGEX);
				}
				expect(results).toStrictEqual<typeof results>(
					results.map(({ id }) => ({
						id,
						updatedAt: Temporal.Now.zonedDateTimeISO(),
						// see Promise.all - all peers are accepting
						reverseAccepted: true,
					})) as typeof results,
				);
			});

			test("some auto-accepting users already had debts picked by the same receipt id", async ({
				ctx,
			}) => {
				const { sessionId, userId } = await insertUserWithSession(ctx);
				const { id: foreignUserId } = await insertUser(ctx);

				const [{ id: foreignPeerId }, { id: selfPeerId }] =
					await insertConnectedPeers(ctx, [userId, foreignUserId]);

				const { id: receiptId } = await insertReceipt(ctx, foreignUserId);
				const { id: counterpartyId } = await insertDebt(
					ctx,
					foreignUserId,
					selfPeerId,
					{ receiptId },
				);

				// Verify unrelated data doesn't affect the result
				await insertPeer(ctx, userId);
				await insertUserSettings(ctx, userId, {
					manualAcceptDebts: true,
				});
				await insertPeer(ctx, foreignUserId);

				const caller = createCaller(createAuthContext(ctx, sessionId));
				const results = await expectDatabaseDiffSnapshot(ctx, () =>
					runInBand([
						() =>
							caller.procedure({
								...getValidDebt(foreignPeerId),
								receiptId,
							}),
						() => caller.procedure(getValidDebt(foreignPeerId)),
						() => caller.procedure(getValidDebt(foreignPeerId)),
					]),
				);
				expect(results).toHaveLength(3);
				for (const { id } of results) {
					expect(id).toMatch(UUID_REGEX);
				}
				expect(results).toStrictEqual<typeof results>(
					results.map(({ id }) => ({
						id,
						updatedAt: Temporal.Now.zonedDateTimeISO(),
						// see Promise.all - all peers are accepting
						reverseAccepted: true,
					})) as typeof results,
				);
				expect(results[0].id).toStrictEqual(counterpartyId);
			});

			test("partially with errors", async ({ ctx }) => {
				const { sessionId, userId } = await insertUserWithSession(ctx);
				const { id: foreignUserId } = await insertUser(ctx);

				const fakePeerId = faker.string.uuid();
				const [{ id: foreignPeerId }] = await insertConnectedPeers(ctx, [
					userId,
					foreignUserId,
				]);

				const caller = createCaller(createAuthContext(ctx, sessionId));
				const results = await runInBand([
					() => caller.procedure(getValidDebt(foreignPeerId)),
					() =>
						caller.procedure(getValidDebt(fakePeerId)).catch((error) => error),
				]);
				expect(results).toHaveLength(2);
				expect(results[0].id).toMatch(UUID_REGEX);
				expect(results[0]).toStrictEqual<(typeof results)[0]>({
					id: results[0].id,
					updatedAt: Temporal.Now.zonedDateTimeISO(),
					reverseAccepted: true,
				});
				expect(results[1]).toBeInstanceOf(Error);
				expectLocalTRPCError(
					results[1] as Error,
					"NOT_FOUND",
					`Peer "${fakePeerId}" does not exist.`,
				);
			});
		});

		describe("auto-accepted by the counterparty", () => {
			test("counterparty's debt didn't exist before", async ({ ctx }) => {
				const { sessionId, userId } = await insertUserWithSession(ctx);
				const { id: foreignUserId } = await insertUser(ctx);
				const [{ id: foreignPeerId }] = await insertConnectedPeers(ctx, [
					userId,
					foreignUserId,
				]);
				const { id: receiptId } = await insertReceipt(ctx, userId);

				// Verify unrelated data doesn't affect the result
				await insertPeer(ctx, userId);
				await insertUserSettings(ctx, userId, {
					manualAcceptDebts: true,
				});
				await insertPeer(ctx, foreignUserId);

				const caller = createCaller(createAuthContext(ctx, sessionId));
				const result = await expectDatabaseDiffSnapshot(ctx, () =>
					caller.procedure({ ...getValidDebt(foreignPeerId), receiptId }),
				);
				expect(result.id).toMatch(UUID_REGEX);
				expect(result).toStrictEqual<typeof result>({
					id: result.id,
					updatedAt: Temporal.Now.zonedDateTimeISO(),
					reverseAccepted: true,
				});
			});

			test("counterparty's debt did exist before - picked by receipt id & owner  user id", async ({
				ctx,
			}) => {
				const { sessionId, userId } = await insertUserWithSession(ctx);
				const { id: foreignUserId } = await insertUser(ctx);
				const [{ id: foreignPeerId }, { id: foreignSelfPeerId }] =
					await insertConnectedPeers(ctx, [userId, foreignUserId]);
				const { id: receiptId } = await insertReceipt(ctx, userId);

				// Existing counter-debt
				const { id: counterpartyId } = await insertDebt(
					ctx,
					foreignUserId,
					foreignSelfPeerId,
					{ receiptId },
				);

				// Verify unrelated data doesn't affect the result
				await insertPeer(ctx, userId);
				await insertUserSettings(ctx, userId, {
					manualAcceptDebts: true,
				});
				await insertPeer(ctx, foreignUserId);

				const caller = createCaller(createAuthContext(ctx, sessionId));
				const result = await expectDatabaseDiffSnapshot(ctx, () =>
					caller.procedure({ ...getValidDebt(foreignPeerId), receiptId }),
				);
				expect(result.id).toMatch(UUID_REGEX);
				expect(result).toStrictEqual<typeof result>({
					id: result.id,
					updatedAt: Temporal.Now.zonedDateTimeISO(),
					reverseAccepted: true,
				});
				expect(result.id).toStrictEqual(counterpartyId);
			});
		});
	});
});
