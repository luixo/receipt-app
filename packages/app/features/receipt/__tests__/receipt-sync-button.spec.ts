import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";
import assert from "node:assert";
import { isNonNullish } from "remeda";

import { test as participantTest } from "~app/features/receipt-components/__tests__/receipt-participant.utils";
import type { Debt } from "~app/trpc-types";
import { getParticipantSums } from "~app/utils/receipt-item";
import {
	MAX_DEBT_NOTE_LENGTH,
	MAX_RECEIPT_NAME_LENGTH,
} from "~app/utils/validation";
import { fixedTime } from "~tests/frontend/consts";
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
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import {
	defaultGenerateReceipt,
	defaultGenerateReceiptItems,
	defaultGenerateReceiptItemsWithConsumers,
} from "~tests/frontend/generators/receipts";
import { getMutationsByKey } from "~tests/frontend/utils/queries";

import { test as debtTest } from "./debts.utils";

const test = mergeTests(debtTest, participantTest);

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
	test("Sync limits the debt note for a maximum-length receipt name", async ({
		api,
		mockReceipt,
		openReceipt,
		propagateDebtsButton,
		awaitCacheKey,
	}) => {
		const { receipt } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
			generateDebts: () => [],
			generateReceipt: (opts) => ({
				...defaultGenerateReceipt(opts),
				name: "🧾".repeat(MAX_RECEIPT_NAME_LENGTH),
			}),
		});
		let note = "";
		api.mockFirst("debts.add", ({ input }) => {
			({ note } = input);
			return {
				id: "added-receipt-debt",
				updatedAt: fixedTime,
				reverseAccepted: false,
			};
		});
		await openReceipt(receipt);
		await propagateDebtsButton.click();
		await awaitCacheKey("debts.add");
		expect(Array.from(note)).toHaveLength(MAX_DEBT_NOTE_LENGTH);
		expect(note).toMatch(/^Receipt "🧾+…"$/u);
	});

	test("Sync removes the debt after the last item is removed", async ({
		api,
		page,
		modal,
		mockReceipt,
		openReceiptWithDebts,
		updateDebtsButton,
		syncedDebtsButton,
		awaitCacheKey,
	}) => {
		const { receipt, receiptDebts } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
			generateReceiptItems: (opts) =>
				defaultGenerateReceiptItems(opts).slice(0, 1),
		});
		const [debt] = receiptDebts;
		assert.ok(debt);
		const edit = api.createPause();
		api.mockFirst("receiptItems.remove", () => edit.promise);
		api.mockFirst("debts.remove", { reverseRemoved: false });
		await openReceiptWithDebts(receipt);
		await page.getByTestId("receipt-item-menu").press("Enter");
		await page.getByRole("menuitem", { name: "Remove item" }).press("Enter");
		await modal("Remove modal").getByRole("button", { name: "Yes" }).click();
		await awaitCacheKey("receiptItems.remove", { pending: 1 });
		await expect(updateDebtsButton).toBeDisabled();
		edit.resolve();
		await awaitCacheKey("receiptItems.remove", 1);
		await updateDebtsButton.click();
		await awaitCacheKey("debts.remove", { input: { id: debt.id }, success: 1 });
		await expect(syncedDebtsButton).toBeDisabled();
	});

	test("Update debts removes only the former participant's linked debt", async ({
		api,
		page,
		modal,
		mockReceipt,
		openReceiptWithDebts,
		openParticipantsPicker,
		participantRow,
		removeParticipantButton,
		participantsPicker,
		updateDebtsButton,
		syncedDebtsButton,
		awaitCacheKey,
	}) => {
		const { receipt, peers, receiptDebts } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 2 }),
			// Each peer shares a different item with the owner.
			generateReceiptItemsWithConsumers: (opts) =>
				defaultGenerateReceiptItemsWithConsumers(opts)
					.slice(0, 2)
					.map((item, index) => ({
						...item,
						price: 1200n,
						quantity: 1,
						consumers: item.consumers.filter((_, i) => i !== index),
					})),
		});
		const [peer] = peers;
		const [debt, retained] = receiptDebts;
		assert.ok(peer && debt && retained);
		expect(debt.peerId).toBe(peer.id);
		const edit = api.createPause();
		api.mockFirst("receiptParticipants.remove", () => edit.promise);
		const removed: string[] = [];
		api.mockFirst("debts.remove", ({ input }) => {
			removed.push(input.id);
			return { reverseRemoved: false };
		});
		await openReceiptWithDebts(receipt);
		await expect(syncedDebtsButton).toBeDisabled();
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await row.locator(removeParticipantButton).click();
		const confirmation = modal().filter({ hasText: "Are you sure?" });
		await confirmation.getByRole("button", { name: "Yes" }).click();
		await awaitCacheKey("receiptParticipants.remove", { pending: 1 });
		await expect(row).not.toBeAttached();
		await page.keyboard.press("Escape");
		await expect(participantsPicker).toBeHidden();
		await expect(updateDebtsButton).toBeDisabled();
		edit.resolve();
		await awaitCacheKey("receiptParticipants.remove");
		await expect(updateDebtsButton).toBeEnabled();
		expect(removed).toEqual([]);
		await updateDebtsButton.click();
		await awaitCacheKey("debts.remove");
		await expect(syncedDebtsButton).toBeDisabled();
		expect(removed).toEqual([debt.id]);
	});

	test("Sync waits for zero-balance removals and retries only the failed removal", async ({
		api,
		mockReceipt,
		openReceiptWithDebts,
		updateDebtsButton,
		syncedDebtsButton,
		awaitCacheKey,
	}) => {
		const { receipt, peers, receiptDebts } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 4 }),
			generateDebts: (opts) =>
				remapDebts([ourSynced, ourSynced, ourNonExistent, ourDesynced])(
					defaultGenerateDebtsFromReceipt(opts),
				),
			// The first two peers no longer consume anything, but their debts remain.
			generateReceipt: (opts) =>
				defaultGenerateReceipt({
					...opts,
					receiptItemsWithConsumers: opts.receiptItemsWithConsumers.map(
						(item) => ({
							...item,
							consumers: item.consumers.slice(2),
						}),
					),
				}),
		});
		const added = peers.at(2);
		const [firstDebt, secondDebt, updatedDebt] = receiptDebts;
		assert.ok(added && firstDebt && secondDebt && updatedDebt);
		api.mockFirst("debts.add", {
			id: "added-receipt-debt",
			updatedAt: fixedTime,
			reverseAccepted: false,
		});
		api.mockFirst("debts.update", {
			updatedAt: fixedTime,
			reverseUpdated: false,
		});
		api.mockFirst("debts.remove", { reverseRemoved: true });
		const pause = api.createPause();
		const unmockError = api.mockFirst(
			"debts.remove",
			async ({ input, next }) => {
				if (input.id === firstDebt.id) {
					await pause.promise;
					throw new TRPCError({
						code: "FORBIDDEN",
						message: "Cannot remove debt",
					});
				}
				return next();
			},
		);
		const writes = async () => {
			const actions = await api.getActions();
			return actions.filter(([, key]) =>
				["debts.add", "debts.update", "debts.remove"].includes(key),
			);
		};
		await openReceiptWithDebts(receipt);
		expect(await writes()).toEqual([]);
		await updateDebtsButton.click();
		await awaitCacheKey("debts.remove", {
			input: { id: secondDebt.id },
			success: 1,
		});
		await awaitCacheKey("debts.remove", {
			input: { id: firstDebt.id },
			pending: 1,
		});
		await expect(updateDebtsButton).toBeDisabled();
		pause.resolve();
		await awaitCacheKey("debts.remove", { error: 1 });
		await expect(updateDebtsButton).toBeEnabled();
		const firstAttempt = await writes();
		expect(firstAttempt.map(([, key]) => key)).toEqual([
			"debts.remove",
			"debts.remove",
		]);
		unmockError();
		await updateDebtsButton.click();
		await awaitCacheKey("debts.remove", {
			input: { id: firstDebt.id },
			success: 1,
		});
		await awaitCacheKey("debts.add");
		await awaitCacheKey("debts.update");
		await expect(syncedDebtsButton).toBeDisabled();
		const mutations = await writes();
		expect(mutations).toHaveLength(5);
		expect(mutations.find(([, key]) => key === "debts.add")?.[2]).toMatchObject(
			{ peerId: added.id },
		);
		expect(
			mutations.find(([, key]) => key === "debts.update")?.[2],
		).toMatchObject({ id: updatedDebt.id });
	});

	for (const failed of ["debts.add", "debts.update"] as const) {
		test(`Partial sync retries only ${failed}`, async ({
			api,
			page,
			mockReceipt,
			openReceiptWithDebts,
			updateDebtsButton,
			propagateDebtsButton,
			syncedDebtsButton,
			awaitCacheKey,
			snapshotQueries,
			verifyToastTexts,
		}) => {
			const { receipt } = await mockReceipt({
				generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 2 }),
				generateDebts: (opts) =>
					remapDebts([ourNonExistent, ourDesynced])(
						defaultGenerateDebtsFromReceipt(opts),
					),
			});
			api.mockFirst("debts.add", () => ({
				id: "added-receipt-debt",
				updatedAt: fixedTime,
				reverseAccepted: false,
			}));
			api.mockFirst("debts.update", () => ({
				updatedAt: fixedTime,
				reverseUpdated: false,
			}));
			const message = `Mock "${failed}" error`;
			const unmockError = api.mockFirst(failed, () => {
				throw new TRPCError({ code: "FORBIDDEN", message });
			});
			const adding = failed === "debts.add";
			const retryButton = {
				"debts.add": propagateDebtsButton,
				"debts.update": updateDebtsButton,
			}[failed];
			await openReceiptWithDebts(receipt);
			await snapshotQueries(
				async () => {
					await updateDebtsButton.click();
					await awaitCacheKey(failed, { error: 1 });
					await awaitCacheKey(adding ? "debts.update" : "debts.add");
					await verifyToastTexts([
						message,
						adding ? "Debt updated successfully" : "Debt added",
					]);
					await expect(retryButton).toBeEnabled();
					await expect(syncedDebtsButton).not.toBeAttached();
					await page.expectUrl({
						to: "/receipts/$id",
						params: { id: receipt.id },
					});
				},
				{ name: "partial" },
			);

			unmockError();
			await snapshotQueries(
				async () => {
					await retryButton.click();
					await awaitCacheKey(failed);
					await verifyToastTexts(
						adding ? "Debt added" : "Debt updated successfully",
					);
					await expect(syncedDebtsButton).toBeDisabled();
					await page.expectUrl({
						to: "/receipts/$id",
						params: { id: receipt.id },
					});
				},
				{ name: "retry" },
			);
		});
	}

	test("'debts.add' and 'debts.update'", async ({
		api,
		icon,
		loader,
		updateDebtsButton,
		propagateDebtsButton,
		syncedDebtsButton,
		mockReceipt,
		awaitCacheKey,
		openReceiptWithDebts,
		snapshotQueries,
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
				updatedAt: fixedTime,
				reverseAccepted:
					addedDebt.peerId
						.split("")
						.reduce((acc, c) => acc + (c.codePointAt(0) || 0), 0) %
						2 ===
					0,
			};
		});
		api.mockFirst("debts.update", ({ input: updatedDebt }) => ({
			updatedAt: fixedTime,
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
			await expect(propagateDebtsButton.locator(loader)).toBeVisible();
			await expect(propagateDebtsButton.locator(icon("send"))).toBeHidden();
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
