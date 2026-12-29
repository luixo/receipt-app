import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { test as currencyTest } from "~app/components/app/__tests__/currencies-picker.utils";
import { test as participantTest } from "~app/features/receipt-components/__tests__/utils";
import { getCurrencySymbol } from "~app/utils/currency";
import { fixedTime, localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import {
	defaultGenerateDebtsFromReceipt,
	ourDesynced,
	remapDebts,
	theirDesynced,
	theirNonExistent,
} from "~tests/frontend/generators/debts";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import { defaultGenerateReceipt } from "~tests/frontend/generators/receipts";

const test = mergeTests(participantTest, currencyTest);

for (const field of ["currency", "date", "name", "item price"] as const) {
	const mutation =
		field === "item price" ? "receiptItems.update" : "receipts.update";

	test(`Bulk and individual sends wait for a receipt ${field} edit to settle`, async ({
		api,
		page,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		awaitCacheKey,
		currencyButton,
		dateInput,
		fillDate,
	}) => {
		const { receipt, peers } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
			generateDebts: () => [],
			generateReceipt: (opts) => ({
				...defaultGenerateReceipt(opts),
				currencyCode: "USD",
			}),
		});
		const [peer] = peers;
		assert.ok(peer);
		const edit = api.createPause();
		api.mockFirst(mutation, async () => {
			await edit.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: "Edit rejected" });
		});
		await openReceipt(receipt);
		const bulk = page.getByRole("button", { name: "Propagate debts" });
		await expect(bulk).toBeEnabled();
		const change = {
			currency: async () => {
				const symbol = getCurrencySymbol(localSettings.locale, "USD");
				await page.getByText(symbol, { exact: true }).first().click();
				await currencyButton("EUR").click();
			},
			date: () => fillDate(dateInput(), receipt.issued.subtract({ days: 5 })),
			"item price": async () => {
				const price = page
					.getByRole("textbox", { name: "Receipt item price" })
					.first();
				await price.fill("2000");
				await price.press("Tab");
			},
			name: async () => {
				await page
					.getByRole("button", { name: "Edit receipt name" })
					.press("Enter");
				await page
					.getByRole("textbox", { name: "Receipt name" })
					.fill("Dinner");
				await page.getByRole("button", { name: "Save receipt name" }).click();
			},
		};
		await change[field]();
		await awaitCacheKey(mutation, { pending: 1 });
		await expect(bulk).toBeDisabled();
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await row.getByTestId("user-avatar").click();
		const send = row.getByRole("button", { name: "Send debt to a peer" });
		await expect(send).toBeDisabled();
		edit.resolve();
		await awaitCacheKey(mutation, { error: 1 });
		await expect(send).toBeEnabled();
		await page.keyboard.press("Escape");
		await expect(bulk).toBeEnabled();
	});
}

test("Only bulk sync removes a zero-balance debt without a counterparty copy", async ({
	api,
	page,
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRow,
	awaitCacheKey,
}) => {
	const { receipt, peers, receiptDebts } = await mockReceipt({
		generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
		generateDebts: (opts) =>
			remapDebts(theirNonExistent)(defaultGenerateDebtsFromReceipt(opts)),
		generateReceipt: (opts) => ({ ...defaultGenerateReceipt(opts), items: [] }),
	});
	const [peer] = peers;
	const [debt] = receiptDebts;
	assert.ok(peer && debt);
	api.mockFirst("debts.remove", { reverseRemoved: false });
	await openReceipt(receipt);
	const sync = page.getByRole("button", { name: "Update debts" });
	await expect(sync).toBeEnabled();
	await openParticipantsPicker();
	const row = participantRow(peer.name);
	await row.getByTestId("user-avatar").click();
	await expect(row.getByRole("button", { name: "Pick role" })).toBeVisible();
	await expect(
		row.getByRole("button", { name: "Remove debt for a peer" }),
	).not.toBeAttached();
	await page.keyboard.press("Escape");
	await sync.click();
	await awaitCacheKey("debts.remove", { input: { id: debt.id }, success: 1 });
	await expect(page.getByRole("button", { name: "Synced" })).toBeDisabled();
});

test("Unassigned items block both individual and bulk debt removal", async ({
	page,
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRow,
}) => {
	const { receipt, peers } = await mockReceipt({
		generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
		generateReceipt: (opts) => ({
			...defaultGenerateReceipt(opts),
			items: opts.receiptItemsWithConsumers.map((item) => ({
				...item,
				consumers: [],
			})),
		}),
	});
	const [peer] = peers;
	assert.ok(peer);
	await openReceipt(receipt);
	await expect(
		page.getByRole("button", { name: "Update debts" }),
	).toBeDisabled();
	await openParticipantsPicker();
	const row = participantRow(peer.name);
	await row.getByTestId("user-avatar").click();
	await expect(
		row.getByRole("button", { name: "Remove debt for a peer" }),
	).toBeDisabled();
});

for (const action of ["Send", "Update"]) {
	test(`Unassigned items block individual ${action} for a nonzero balance`, async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
	}) => {
		const { receipt, peers } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
			generateDebts: (opts) =>
				action === "Send"
					? []
					: remapDebts(ourDesynced)(defaultGenerateDebtsFromReceipt(opts)),
			generateReceipt: (opts) => ({
				...defaultGenerateReceipt(opts),
				items: opts.receiptItemsWithConsumers.map((item, index) =>
					index === 0 ? { ...item, consumers: [] } : item,
				),
			}),
		});
		const [peer] = peers;
		assert.ok(peer);
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await row.getByTestId("user-avatar").click();
		await expect(
			row.getByRole("button", {
				name:
					action === "Send" ? "Send debt to a peer" : "Update debt for a peer",
			}),
		).toBeDisabled();
	});
}

test("Owner sends a missing debt to a peer with receipt metadata", async ({
	api,
	faker,
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRow,
	awaitCacheKey,
	snapshotQueries,
}) => {
	const { receipt, peers } = await mockReceipt({ generateDebts: () => [] });
	const [peer] = peers;
	assert.ok(peer);
	api.mockFirst("debts.add", {
		id: faker.string.uuid(),
		updatedAt: fixedTime,
		reverseAccepted: false,
	});
	await openReceipt(receipt);
	await openParticipantsPicker();
	const row = participantRow(peer.name);
	await row.getByTestId("user-avatar").click();
	await snapshotQueries(async () => {
		await row.getByRole("button", { name: "Send debt to a peer" }).click();
		await awaitCacheKey("debts.add", 1);
	});
});

for (const operation of ["add", "update"]) {
	test(`An oversized ${operation} blocks the entire sync and the affected participant`, async ({
		api,
		page,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
	}) => {
		const { receipt, peers } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 2 }),
			generateDebts:
				operation === "add" ? () => [] : defaultGenerateDebtsFromReceipt,
			generateReceipt: (opts) => ({
				...defaultGenerateReceipt(opts),
				items: opts.receiptItemsWithConsumers
					.slice(0, 2)
					.map((item, index) => ({
						...item,
						price: index === 0 ? 1000n : 10_000_000_000n,
						quantity: index === 0 ? 1 : 1_000_000_000,
						consumers: item.consumers.slice(index, index + 1),
					})),
			}),
		});
		const [small, large] = peers;
		assert.ok(small && large);
		await openReceipt(receipt);
		const warning = "Cannot sync: a debt amount is outside the allowed range";
		await expect(page.getByRole("button", { name: warning })).toBeDisabled();
		await openParticipantsPicker();
		const row = participantRow(large.name);
		await row.getByTestId("user-avatar").click();
		await expect(row.getByRole("button", { name: warning })).toBeDisabled();
		const validRow = participantRow(small.name);
		await validRow.getByTestId("user-avatar").click();
		await expect(
			validRow.getByRole("button", {
				name:
					operation === "add"
						? "Send debt to a peer"
						: "Update debt for a peer",
			}),
		).toBeEnabled();
		const actions = await api.getActions();
		expect(
			actions.filter(([, key]) =>
				["debts.add", "debts.update", "debts.remove"].includes(key),
			),
		).toEqual([]);
	});
}

test("Owner updates a mismatched outgoing debt; reverse mismatch alone does not offer update", async ({
	api,
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRow,
	awaitCacheKey,
	snapshotQueries,
}) => {
	const { receipt, peers } = await mockReceipt({
		generateDebts: (opts) =>
			remapDebts(ourDesynced)(defaultGenerateDebtsFromReceipt(opts)),
	});
	const [peer] = peers;
	assert.ok(peer);
	api.mockFirst("debts.update", {
		updatedAt: fixedTime,
		reverseUpdated: false,
	});
	await openReceipt(receipt);
	await openParticipantsPicker();
	const row = participantRow(peer.name);
	await row.getByTestId("user-avatar").click();
	await snapshotQueries(async () => {
		await row.getByRole("button", { name: "Update debt for a peer" }).click();
		await awaitCacheKey("debts.update", 1);
	});
});

test("A matching outgoing debt retains the sync action when only the reverse side differs", async ({
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRow,
}) => {
	const { receipt, peers } = await mockReceipt({
		generateDebts: (opts) =>
			remapDebts(theirDesynced)(defaultGenerateDebtsFromReceipt(opts)),
	});
	const [peer] = peers;
	assert.ok(peer);
	await openReceipt(receipt);
	await openParticipantsPicker();
	const row = participantRow(peer.name);
	await row.getByTestId("user-avatar").click();
	await expect(
		row.getByRole("button", { name: "Update debt for a peer" }),
	).not.toBeAttached();
});

test("Individual send waits for bulk sync and allows retry after failure", async ({
	api,
	page,
	mockReceipt,
	openReceipt,
	populatedParticipantsPreview,
	openParticipantsPicker,
	participantRow,
	awaitCacheKey,
}) => {
	const { receipt, peers } = await mockReceipt({
		generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
		generateDebts: () => [],
	});
	const [peer] = peers;
	assert.ok(peer);
	const pause = api.createPause();
	api.mockFirst("debts.add", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: "Send failed" });
	});
	await openReceipt(receipt);
	await page.getByRole("button", { name: "Propagate debts" }).click();
	await awaitCacheKey("debts.add", { pending: 1 });
	await expect(populatedParticipantsPreview).toBeDisabled();
	pause.resolve();
	await awaitCacheKey("debts.add", { error: 1 });
	await openParticipantsPicker();
	const row = participantRow(peer.name);
	await row.getByTestId("user-avatar").click();
	const send = row.getByRole("button", { name: "Send debt to a peer" });
	await expect(send).toBeEnabled();
});

test(`'debts.add' mutation`, async ({
	api,
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRow,
	awaitCacheKey,
	snapshotQueries,
	verifyToastTexts,
	withLoader,
}) => {
	const { receipt, peers } = await mockReceipt({ generateDebts: () => [] });
	const [peer] = peers;
	assert.ok(peer);
	const pause = api.createPause();
	const mockErrorMessage = `Mock "debts.add" error`;
	api.mockFirst("debts.add", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
	});
	await openReceipt(receipt);
	await openParticipantsPicker();
	const row = participantRow(peer.name);
	await row.getByTestId("user-avatar").click();
	const send = row.getByRole("button", { name: "Send debt to a peer" });
	await snapshotQueries(
		async () => {
			await send.click();
			await awaitCacheKey("debts.add", { pending: 1 });
			await expect(withLoader(send)).toBeDisabled();
		},
		{ name: "add-debt-pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("debts.add", { error: 1 });
			await verifyToastTexts(`Error adding debt: ${mockErrorMessage}`);
			await expect(send).toBeVisible();
			await expect(send).toBeEnabled();
		},
		{ name: "add-debt-error" },
	);
});

test(`'debts.update' mutation`, async ({
	api,
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRow,
	awaitCacheKey,
	snapshotQueries,
	verifyToastTexts,
	toast,
}) => {
	const { receipt, peers } = await mockReceipt({
		generateDebts: (opts) =>
			remapDebts(ourDesynced)(defaultGenerateDebtsFromReceipt(opts)),
	});
	const [peer] = peers;
	assert.ok(peer);
	const pause = api.createPause();
	const mockErrorMessage = `Mock "debts.update" error`;
	api.mockFirst("debts.update", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
	});
	await openReceipt(receipt);
	await openParticipantsPicker();
	const row = participantRow(peer.name);
	await row.getByTestId("user-avatar").click();
	const update = row.getByRole("button", { name: "Update debt for a peer" });
	await snapshotQueries(
		async () => {
			await update.click();
			await awaitCacheKey("debts.update", { pending: 1 });
			await expect(update).not.toBeAttached();
			await expect(toast).toContainText("Loading..");
		},
		{ name: "update-debt-pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("debts.update", { error: 1 });
			await verifyToastTexts(`Error updating debt: ${mockErrorMessage}`);
			await expect(
				row.getByRole("button", { name: "Update debt for a peer" }),
			).toBeVisible();
		},
		{ name: "update-debt-error" },
	);
});

test(`"debts.get" suspense`, async ({
	api,
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRows,
	icon,
	consoleManager,
}) => {
	const { receipt } = await mockReceipt({
		generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
		generateDebts: (opts) =>
			remapDebts(ourDesynced)(defaultGenerateDebtsFromReceipt(opts)),
	});
	const pause = api.createPause();
	const mockErrorMessage = `Mock "debts.get" error`;
	consoleManager.ignore(mockErrorMessage);
	api.mockFirst("debts.get", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
	});
	await openReceipt(receipt);
	await openParticipantsPicker();
	const row = participantRows.last();
	await row.getByTestId("user-avatar").click();
	await expect(row.locator(icon("sync"))).toBeVisible();
	const updateDebtButton = row.getByRole("button", {
		name: "Update debt for a peer",
	});
	await expect(updateDebtButton).not.toBeAttached();
	pause.resolve();
	await expect(row.getByTestId("error-message")).toContainText(
		mockErrorMessage,
	);
});
