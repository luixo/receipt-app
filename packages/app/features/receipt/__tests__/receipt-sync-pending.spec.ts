import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { test as partButtonsTest } from "~app/components/app/__tests__/part-buttons.utils";
import { test as itemTest } from "~app/features/receipt-components/__tests__/receipt-item.utils";
import { test as participantsTest } from "~app/features/receipt-components/__tests__/utils";
import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import {
	defaultGenerateDebtsFromReceipt,
	ourDesynced,
	remapDebts,
} from "~tests/frontend/generators/debts";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import type { GenerateReceiptItemsWithConsumers } from "~tests/frontend/generators/receipts";

import { test as debtsTest } from "./debts.utils";

const test = mergeTests(debtsTest, itemTest, participantsTest, partButtonsTest);

const generateSharedItem: GenerateReceiptItemsWithConsumers = ({
	receiptItems,
	participants,
}) =>
	receiptItems.slice(0, 1).map((item) => ({
		...item,
		price: 1000n,
		quantity: 1,
		consumers: participants
			.filter(({ role }, index) => role === "owner" || index === 0)
			.map(({ peerId, createdAt }) => ({ peerId, createdAt, part: 1 })),
		payers: [],
	}));

test("Bulk and individual sends wait for price rollback and use the saved share", async ({
	api,
	mockReceipt,
	openReceipt,
	itemPrice,
	awaitCacheKey,
	propagateDebtsButton,
	openParticipantsPicker,
	participantRow,
	sendDebtButton,
}) => {
	const { receipt, peers } = await mockReceipt({
		generateReceiptItemsWithConsumers: generateSharedItem,
		generateDebts: () => [],
	});
	const [peer] = peers;
	assert.ok(peer);
	const pause = api.createPause();
	api.mockFirst("receiptItems.update", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: "Cannot update price" });
	});
	api.mockFirst("debts.add", {
		id: "added-receipt-debt",
		updatedAt: fixedTime,
		reverseAccepted: false,
	});
	await openReceipt(receipt);
	await itemPrice.fill("30");
	try {
		await propagateDebtsButton.click();
		await awaitCacheKey("receiptItems.update", { pending: 1 });
		await expect(propagateDebtsButton).toBeDisabled();
		await openParticipantsPicker();
		await participantRow(peer.name).getByTestId("user-avatar").click();
		await expect(sendDebtButton).toBeDisabled();
	} finally {
		pause.resolve();
	}
	await awaitCacheKey("receiptItems.update", { error: 1 });
	await sendDebtButton.click();
	await awaitCacheKey("debts.add");
	const actions = await api.getActions();
	expect(
		actions.filter(([, key]) => key === "debts.add").map((action) => action[2]),
	).toMatchObject([{ peerId: peer.id, amount: 500n }]);
});

test("Clicking Sync to leave the date field saves the date first", async ({
	api,
	mockReceipt,
	openReceipt,
	dateInput,
	awaitCacheKey,
	propagateDebtsButton,
}) => {
	const { receipt } = await mockReceipt({
		generateReceiptItemsWithConsumers: generateSharedItem,
		generateDebts: () => [],
	});
	const pause = api.createPause();
	api.mockFirst("receipts.update", () => pause.promise);
	await openReceipt(receipt);
	await dateInput()
		.getByRole("spinbutton", { name: /^year/i })
		.press("ArrowDown");
	try {
		await propagateDebtsButton.click();
		await awaitCacheKey("receipts.update", { pending: 1 });
		await expect(propagateDebtsButton).toBeDisabled();
		const actions = await api.getActions();
		expect(actions.map(([, key]) => key)).not.toContain("debts.add");
	} finally {
		pause.resolve();
	}
	await awaitCacheKey("receipts.update");
	await expect(propagateDebtsButton).toBeEnabled();
});

test("Clicking Sync to leave a share input waits for its autosave", async ({
	api,
	card,
	itemPart,
	mockReceipt,
	openReceipt,
	awaitCacheKey,
	propagateDebtsButton,
}) => {
	const { receipt } = await mockReceipt({
		generateReceiptItemsWithConsumers: generateSharedItem,
		generateDebts: () => [],
	});
	const pause = api.createPause();
	api.mockFirst("receiptItemConsumers.update", () => pause.promise);
	await openReceipt(receipt);
	await itemPart(1, 2).first().click();
	await card.getByRole("textbox", { name: "Item consumer part" }).fill("3");
	try {
		await propagateDebtsButton.click();
		await awaitCacheKey("receiptItemConsumers.update", { pending: 1 });
		await expect(propagateDebtsButton).toBeDisabled();
	} finally {
		pause.resolve();
	}
	await awaitCacheKey("receiptItemConsumers.update");
	await expect(propagateDebtsButton).toBeEnabled();
});

test("Sync waits for a queued share edit and its server response", async ({
	api,
	page,
	mockReceipt,
	openReceipt,
	partButtonsUp,
	awaitCacheKey,
	propagateDebtsButton,
}) => {
	await page.clock.install();
	const { receipt } = await mockReceipt({
		generateReceiptItemsWithConsumers: generateSharedItem,
		generateDebts: () => [],
	});
	const pause = api.createPause();
	api.mockFirst("receiptItemConsumers.update", () => pause.promise);
	await openReceipt(receipt);
	await expect(propagateDebtsButton).toBeEnabled();
	try {
		await partButtonsUp.click();
		await expect(propagateDebtsButton).toBeDisabled();
		const actions = await api.getActions();
		expect(actions.map(([, key]) => key)).not.toContain(
			"receiptItemConsumers.update",
		);
		await page.clock.fastForward(2000);
		await awaitCacheKey("receiptItemConsumers.update", { pending: 1 });
		await expect(propagateDebtsButton).toBeDisabled();
	} finally {
		pause.resolve();
	}
	await awaitCacheKey("receiptItemConsumers.update");
	await expect(propagateDebtsButton).toBeEnabled();
});

test("Receipt edits and participant picker stay disabled through both sync phases", async ({
	api,
	page,
	mockReceipt,
	openReceiptWithDebts,
	awaitCacheKey,
	updateDebtsButton,
	itemPrice,
	itemQuantity,
	itemPayers,
	itemConsumers,
	itemMenu,
	partButtonsUp,
	populatedParticipantsPreview,
}) => {
	const { receipt } = await mockReceipt({
		generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 2 }),
		generateReceiptItemsWithConsumers: generateSharedItem,
		generateDebts: (opts) => {
			const [, previousConsumer] = opts.participants;
			assert.ok(previousConsumer);
			return defaultGenerateDebtsFromReceipt(opts).map((debt) => ({
				...debt,
				peerId: previousConsumer.peerId,
			}));
		},
	});
	const removal = api.createPause();
	api.mockFirst("debts.remove", async () => {
		await removal.promise;
		return { reverseRemoved: true };
	});
	const pause = api.createPause();
	api.mockFirst("debts.add", async () => {
		await pause.promise;
		return {
			id: "added-receipt-debt",
			updatedAt: fixedTime,
			reverseAccepted: false,
		};
	});
	await openReceiptWithDebts(receipt);
	await updateDebtsButton.click();
	try {
		await awaitCacheKey("debts.remove", { pending: 1 });
		await expect(itemPrice).toBeDisabled();
		await expect(itemQuantity).toBeDisabled();
		await expect(itemPayers).toBeDisabled();
		await expect(itemConsumers).toBeDisabled();
		await expect(itemMenu).toBeDisabled();
		await expect(partButtonsUp).toBeDisabled();
		await expect(
			page.getByRole("button", { name: "Remove receipt" }),
		).toBeDisabled();
		await expect(populatedParticipantsPreview).toBeDisabled();
		removal.resolve();
		await awaitCacheKey("debts.add", { pending: 1 });
		await expect(populatedParticipantsPreview).toBeDisabled();
		await expect(itemPrice).toBeDisabled();
	} finally {
		removal.resolve();
		pause.resolve();
	}
	await awaitCacheKey("debts.add");
	await expect(itemPrice).toBeEditable();
	await expect(itemPayers).toBeEnabled();
	await expect(partButtonsUp).toBeEnabled();
});

test("An individual update locks the receipt until the failed write rolls back", async ({
	api,
	page,
	mockReceipt,
	openReceiptWithDebts,
	openParticipantsPicker,
	participantRow,
	updateDebtButton,
	updateDebtsButton,
	itemPrice,
	awaitCacheKey,
}) => {
	const { receipt, peers } = await mockReceipt({
		generateReceiptItemsWithConsumers: generateSharedItem,
		generateDebts: (opts) =>
			remapDebts(ourDesynced)(defaultGenerateDebtsFromReceipt(opts)),
	});
	const [peer] = peers;
	assert.ok(peer);
	const pause = api.createPause();
	api.mockFirst("debts.update", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: "Cannot update debt" });
	});
	await openReceiptWithDebts(receipt);
	await openParticipantsPicker();
	await participantRow(peer.name).getByTestId("user-avatar").click();
	try {
		await updateDebtButton.click();
		await awaitCacheKey("debts.update", { pending: 1 });
		await page.keyboard.press("Escape");
		await expect(itemPrice).toBeDisabled();
	} finally {
		pause.resolve();
	}
	await awaitCacheKey("debts.update", { error: 1 });
	await expect(itemPrice).toBeEditable();
	await expect(updateDebtsButton).toBeEnabled();
});
