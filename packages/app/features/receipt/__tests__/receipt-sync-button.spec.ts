import { TRPCError } from "@trpc/server";
import assert from "node:assert";
import { isNonNullish } from "remeda";

import type { Debt } from "~app/trpc-types";
import { getParticipantSums } from "~app/utils/receipt-item";
import { expect } from "~tests/frontend/fixtures";
import {
	defaultGenerateDebtsFromReceipt,
	ourDesynced,
	ourNonExistent,
	ourSynced,
	remapDebts,
	theirDesynced,
	theirSynced,
} from "~tests/frontend/generators/debts";
import { defaultGenerateReceiptItemsWithConsumers } from "~tests/frontend/generators/receipts";
import { getMutationsByKey } from "~tests/frontend/utils/queries";

import { test } from "./debts.utils";

test.describe("Wrapper component", () => {
	test("'debts.get' pending / error", async ({
		api,
		mockReceipt,
		propagateDebtsButton,
		updateDebtsButton,
		errorMessage,
		openReceipt,
		consoleManager,
	}) => {
		const { receipt } = await mockReceipt();

		const debtsGetPause = api.createPause();
		const mockErrorMessage = `Mock "debts.get" error`;
		api.mockFirst("debts.get", async () => {
			await debtsGetPause.promise;
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});
		await openReceipt(receipt);
		await expect(propagateDebtsButton).not.toBeAttached();
		await expect(updateDebtsButton).not.toBeAttached();

		consoleManager.ignore(mockErrorMessage);
		debtsGetPause.resolve();
		await expect(errorMessage(mockErrorMessage)).toBeVisible();
		await expect(propagateDebtsButton).not.toBeAttached();
		await expect(updateDebtsButton).not.toBeAttached();
	});
});

test.describe("Propagate debts button", () => {
	test("Our debts desynced w/ receipt, their debts synced w/ ours", async ({
		mockReceipt,
		openReceiptWithDebts,
		propagateDebtsButton,
		updateDebtsButton,
	}) => {
		const { receipt } = await mockReceipt({
			generateDebts: (opts) =>
				remapDebts(
					ourDesynced,
					theirSynced,
				)(defaultGenerateDebtsFromReceipt(opts)),
		});
		await openReceiptWithDebts(receipt);
		await expect(propagateDebtsButton).toBeHidden();
		await expect(updateDebtsButton).toBeVisible();
	});

	test("Our debts synced w/ receipt, their debts desynced w/ ours", async ({
		mockReceipt,
		openReceiptWithDebts,
		propagateDebtsButton,
		updateDebtsButton,
	}) => {
		const { receipt } = await mockReceipt({
			generateDebts: (opts) =>
				remapDebts(
					ourSynced,
					theirDesynced,
				)(defaultGenerateDebtsFromReceipt(opts)),
		});
		await openReceiptWithDebts(receipt);
		await expect(propagateDebtsButton).toBeHidden();
		await expect(updateDebtsButton).toBeHidden();
	});

	test("Our debts don't exist", async ({
		mockReceipt,
		openReceipt,
		propagateDebtsButton,
		updateDebtsButton,
	}) => {
		const { receipt } = await mockReceipt({
			generateDebts: (opts) =>
				remapDebts(ourNonExistent)(defaultGenerateDebtsFromReceipt(opts)),
		});
		await openReceipt(receipt);
		await expect(propagateDebtsButton).toBeVisible();
		await expect(updateDebtsButton).toBeHidden();
	});

	test("Some debts desynced w/ receipt, some debts don't exist", async ({
		mockReceipt,
		openReceiptWithDebts,
		propagateDebtsButton,
		updateDebtsButton,
	}) => {
		const { receipt } = await mockReceipt({
			generateDebts: (opts) =>
				remapDebts([ourDesynced, ourNonExistent])(
					defaultGenerateDebtsFromReceipt(opts),
				),
		});
		await openReceiptWithDebts(receipt);
		await expect(propagateDebtsButton).toBeHidden();
		await expect(updateDebtsButton).toBeVisible();
	});

	test("Our debts are synced w/ receipts, their debts are synced w/ ours", async ({
		mockReceipt,
		openReceiptWithDebts,
		propagateDebtsButton,
		updateDebtsButton,
	}) => {
		const { receipt } = await mockReceipt({
			generateDebts: (opts) =>
				remapDebts(ourSynced)(defaultGenerateDebtsFromReceipt(opts)),
		});
		await openReceiptWithDebts(receipt);
		await expect(propagateDebtsButton).toBeHidden();
		await expect(updateDebtsButton).toBeHidden();
	});
});

test.describe("Mutations", () => {
	test("'debts.add' and 'debts.update'", async ({
		api,
		updateDebtsButton,
		propagateDebtsButton,
		syncedDebtsButton,
		mockReceipt,
		awaitCacheKey,
		openReceiptWithDebts,
		snapshotQueries,
		fromSubunitToUnit,
		fromUnitToSubunit,
	}) => {
		let originalDebts: Debt[] = [];
		const {
			receipt,
			receiptDebts,
			participants,
			receiptItemsWithConsumers,
			receiptPayers,
		} = await mockReceipt({
			generateDebts: (opts) => {
				originalDebts = defaultGenerateDebtsFromReceipt(opts);
				return remapDebts([ourNonExistent, ourDesynced])(originalDebts);
			},
			generateReceiptItemsWithConsumers: (opts) =>
				defaultGenerateReceiptItemsWithConsumers({
					...opts,
					// Creating a 0 sum participant
					participants: opts.participants.slice(1),
				}),
		});
		const pause = api.createPause();
		api.mockFirst("debts.add", async ({ input: addedDebt }) => {
			await pause.promise;
			const debt = originalDebts.find(
				({ peerId }) => peerId === addedDebt.peerId,
			);
			assert.ok(debt);
			return {
				id: debt.id,
				updatedAt: Temporal.Now.zonedDateTimeISO(),
				reverseAccepted:
					addedDebt.peerId
						.split("")
						.reduce((acc, c) => acc + (c.codePointAt(0) || 0), 0) %
						2 ===
					0,
			};
		});
		api.mockFirst("debts.update", ({ input: updatedDebt }) => ({
			updatedAt: Temporal.Now.zonedDateTimeISO(),
			reverseUpdated:
				updatedDebt.id
					.split("")
					.reduce((acc, c) => acc + (c.codePointAt(0) || 0), 0) %
					2 ===
				0,
		}));

		await openReceiptWithDebts(receipt);
		const { nextQueryCache } = await snapshotQueries(async () => {
			await updateDebtsButton.click();
			const additions = originalDebts.length - receiptDebts.length;
			await awaitCacheKey("debts.add", { pending: additions });
			await awaitCacheKey("debts.update", receiptDebts.length);
			await expect(propagateDebtsButton).toBeDisabled();
			pause.resolve();
			await awaitCacheKey("debts.add", additions);
			await expect(syncedDebtsButton).toBeVisible();
		});
		const addMutationsVariables = getMutationsByKey(
			nextQueryCache,
			"debts.add",
		).map((mutation) => mutation.state.variables);
		const updateMutationsVariables = getMutationsByKey(
			nextQueryCache,
			"debts.update",
		).map((mutation) => mutation.state.variables);
		// Added debts & updated debts & self debt should be less than participants
		// Because at least one participant has zero sum
		expect(participants.length).toBeGreaterThan(
			addMutationsVariables.length + updateMutationsVariables.length + 1,
		);
		const participantSums = getParticipantSums(
			receipt.id,
			receipt.ownerPeerId,
			receiptItemsWithConsumers,
			participants,
			receiptPayers,
			fromUnitToSubunit,
			fromSubunitToUnit,
		);
		const participantTuples = participantSums.map(
			(participant) => [participant.peerId, participant.balance] as const,
		);
		const addedDebts = addMutationsVariables.map(
			(debt) => [debt.peerId, debt.amount] as const,
		);
		// Validate sums of added debts match expected
		expect(addedDebts.map(([, amount]) => amount)).toStrictEqual(
			addedDebts
				.map(
					([peerId]) =>
						participantTuples.find(
							([participantId]) => peerId === participantId,
						)?.[1],
				)
				.filter(isNonNullish),
		);
		const updatedDebts = updateMutationsVariables.map(
			(debt) => [debt.id, debt.update.amount] as const,
		);
		// Validate sums of updated debts match expected
		expect(updatedDebts.map(([, amount]) => amount)).toStrictEqual(
			updatedDebts.map(([debtId]) => {
				const matchedDebt = receiptDebts.find((debt) => debt.id === debtId);
				return participantTuples.find(
					([participantId]) => participantId === matchedDebt?.peerId,
				)?.[1];
			}),
		);
	});
});
