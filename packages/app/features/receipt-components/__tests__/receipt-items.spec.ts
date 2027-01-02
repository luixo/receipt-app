import assert from "node:assert";

import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import {
	defaultGenerateReceipt,
	defaultGenerateReceiptItems,
} from "~tests/frontend/generators/receipts";

import {
	getItemNameInput,
	getItemPriceInput,
	getItemQuantityInput,
} from "./receipt-item.utils";
import {
	emptyItems,
	test,
	timestampedItems,
	unconsumedItems,
} from "./receipt-items.utils";

test("Empty card", async ({
	mockReceipt,
	openReceipt,
	addItemButton,
	itemCards,
	warningSection,
	addItemForm,
	emptyCard,
}) => {
	const { receipt } = await mockReceipt({ generateReceiptItems: emptyItems });
	await openReceipt(receipt);
	await expect(addItemButton).toBeVisible();
	await expect(emptyCard("You have no receipt items yet")).toContainText(
		"Press a button above to add a receipt item",
	);
	await expect(itemCards).toHaveCount(0);
	await expect(warningSection).not.toBeAttached();
	await addItemButton.click();
	await expect(addItemForm).toBeVisible();
	await expect(emptyCard("You have no receipt items yet")).toBeVisible();
});

test("Guest empty items", async ({
	mockReceipt,
	openReceipt,
	addItemButton,
	addItemForm,
}) => {
	const { receipt, peers } = await mockReceipt({
		generateReceiptItems: emptyItems,
		generateReceipt: (options) => ({
			...defaultGenerateReceipt(options),
			ownerPeerId: options.peers[0]?.id ?? options.selfPeerId,
			debts: {
				direction: "incoming",
				id: undefined,
				hasMine: false,
				hasForeign: false,
			},
		}),
	});
	assert.ok(peers[0]);
	await openReceipt(receipt);
	await expect(addItemButton).toBeDisabled();
	await expect(addItemForm).not.toBeAttached();
});

test("Only the new item waits for its server ID before editing or assigning", async ({
	api,
	faker,
	mockReceipt,
	openReceipt,
	addItemButton,
	itemName,
	itemPrice,
	saveItemButton,
	itemCards,
	awaitCacheKey,
}) => {
	const { receipt } = await mockReceipt({
		generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
		generateReceiptItems: (opts) =>
			timestampedItems(defaultGenerateReceiptItems(opts).slice(0, 1)),
		generateReceiptItemsWithConsumers: unconsumedItems,
		generateDebts: () => [],
	});
	const pause = api.createPause();
	const id = faker.string.uuid();
	const assignedIds: string[] = [];
	api.mockFirst("receiptItems.add", async () => {
		await pause.promise;
		return { id, createdAt: fixedTime };
	});
	api.mockFirst("receiptItemConsumers.add", ({ input }) => {
		assignedIds.push(input.itemId);
		return { createdAt: fixedTime };
	});
	await openReceipt(receipt);
	await addItemButton.click();
	await itemName.fill("Coffee");
	await itemPrice.fill("12");
	await itemPrice.press("Tab");
	await saveItemButton.click();
	await awaitCacheKey("receiptItems.add", { pending: 1 });
	await expect(itemCards).toHaveCount(2);
	const added = itemCards.last();
	const everyone = added.getByRole("button", { name: "Consumed by everyone" });
	const controls = [
		getItemNameInput(added),
		getItemPriceInput(added),
		getItemQuantityInput(added),
		added.getByRole("button", { name: "Choose a payer" }),
		added.getByRole("button", { name: "Choose consumers" }),
		added.getByTestId("receipt-item-menu"),
		everyone,
	];
	for (const control of controls) {
		await expect(control).toBeDisabled();
	}
	await expect(getItemPriceInput(itemCards.first())).toBeEditable();
	await expect(
		itemCards.first().getByRole("button", { name: "Consumed by everyone" }),
	).toBeEnabled();
	pause.resolve();
	await awaitCacheKey("receiptItems.add");
	for (const control of controls) {
		await expect(control).toBeEnabled();
	}
	await everyone.click();
	await awaitCacheKey("receiptItemConsumers.add", { success: 2 });
	expect(assignedIds).toEqual([id, id]);
});

test("Cards ordering doesn't change from what API returned", async ({
	mockReceipt,
	openReceipt,
	itemCards,
	itemCardNames,
}) => {
	const { receipt } = await mockReceipt({
		generateReceiptItems: (options) =>
			timestampedItems(defaultGenerateReceiptItems(options).slice(0, 3)),
		generateReceipt: (options) => {
			const original = options.receiptItemsWithConsumers;
			assert.ok(original[0] && original[1] && original[2]);
			return {
				...defaultGenerateReceipt(options),
				items: [original[2], original[0], original[1]],
			};
		},
	});
	const apiOrder = receipt.items.map((item) => item.name);
	await openReceipt(receipt);
	await expect(itemCards).toHaveCount(3);
	const names = await itemCardNames.all();
	const rendered = await Promise.all(names.map((name) => name.inputValue()));
	expect(rendered).toEqual(
		receipt.items
			.toSorted((a, b) =>
				Temporal.ZonedDateTime.compare(a.createdAt, b.createdAt),
			)
			.map((item) => item.name),
	);
	expect(receipt.items.map((item) => item.name)).toEqual(apiOrder);
});
