import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { formatCurrency } from "~app/utils/currency";
import { getItemTotal } from "~app/utils/receipt-item";
import { localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";

import { test } from "./receipt-item.utils";

test.describe("Editable item", () => {
	test("One consumer", async ({ mockItem, openReceipt, card, itemName }) => {
		const { receipt, item } = await mockItem({ consumers: 1 });
		await openReceipt(receipt);
		await expect(itemName).toHaveValue(item.name);
		await expect(
			card.getByText(
				formatCurrency(
					localSettings.locale,
					receipt.currencyCode,
					getItemTotal(item),
				),
			),
		).toBeVisible();
		await expect(card.getByText("Consumed by everyone")).toBeVisible();
		await expect(
			card.getByRole("button").filter({ hasText: " / " }),
		).toHaveCount(0);
	});

	test(`'Consumed by everyone' button`, async ({
		api,
		mockItem,
		openReceipt,
		card,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		const pause = api.createPause();
		api.mockFirst("receiptItemConsumers.add", async () => {
			await pause.promise;
			return { createdAt: Temporal.Now.zonedDateTimeISO() };
		});
		const { receipt, item, peers } = await mockItem({ consumers: 1 });
		await openReceipt(receipt);
		await snapshotQueries(async () => {
			await card.getByRole("button", { name: "Consumed by everyone" }).click();
			await Promise.all(
				peers.map(({ id }) =>
					awaitCacheKey("receiptItemConsumers.add", {
						input: { itemId: item.id, peerId: id, part: 1 },
						pending: 1,
					}),
				),
			);
			pause.resolve();
			await awaitCacheKey("receiptItemConsumers.add", {
				success: peers.length,
			});
		});
		await expect(card.getByText("Consumed by everyone")).not.toBeAttached();
	});
});

test.describe("Guest item", () => {
	test("Viewer view", async ({
		dateInput,
		page,
		mockItem,
		openReceipt,
		card,
		itemName,
		itemPrice,
		itemQuantity,
		itemPayers,
		itemConsumers,
	}) => {
		const { receipt, item } = await mockItem({ role: "viewer" });
		await openReceipt(receipt);
		const dateField = dateInput();
		await expect(dateField).toBeDisabled();
		await expect(dateField.getByRole("button")).toBeDisabled();
		// Click where the disabled input passes pointer events to its wrapper.
		await dateField.scrollIntoViewIfNeeded();
		const bounds = await dateField.boundingBox();
		assert.ok(bounds);
		await page.mouse.click(
			bounds.x + bounds.width / 2,
			bounds.y + bounds.height / 2,
		);
		await expect(page.getByRole("grid")).toBeHidden();
		await expect(card.getByText(item.name)).toBeVisible();
		await expect(itemName).toHaveCount(0);
		await expect(itemPrice).toHaveCount(0);
		await expect(itemQuantity).toHaveCount(0);
		await expect(itemPayers).toHaveCount(0);
		await expect(itemConsumers).toHaveCount(0);
		await expect(
			card.getByRole("button", { name: "Consumed by everyone" }),
		).toHaveCount(0);
	});

	test("Editor view", async ({
		mockItem,
		openReceipt,
		itemName,
		itemPayers,
		itemConsumers,
	}) => {
		const { receipt } = await mockItem({ role: "editor" });
		await openReceipt(receipt);
		await expect(itemName).toBeVisible();
		await expect(itemPayers).toBeVisible();
		await expect(itemConsumers).toBeVisible();
	});
});

test.describe(`"receiptItems.remove" mutation`, () => {
	test("Items with consumers require confirmation after the menu closes", async ({
		api,
		mockItem,
		openReceipt,
		card,
		itemMenu,
		page,
		modal,
		awaitCacheKey,
	}) => {
		const { receipt, item } = await mockItem();
		await openReceipt(receipt);
		const removeAction = page.getByRole("menuitem", { name: "Remove item" });
		const dialog = modal("Remove modal");
		await itemMenu.click();
		await removeAction.click({ position: { x: 4, y: 12 } });
		await expect(removeAction).toBeHidden();
		await expect(dialog).toContainText("This will remove item");
		await dialog.getByRole("button", { name: "No" }).click();
		await expect(card).toBeVisible();

		api.mockFirst("receiptItems.remove", undefined);
		await itemMenu.press("Enter");
		await removeAction.press("Enter");
		await dialog.getByRole("button", { name: "Yes" }).click();
		await awaitCacheKey("receiptItems.remove", {
			success: 1,
			input: { id: item.id },
		});
		await expect(card).not.toBeAttached();
	});

	test("success", async ({
		api,
		mockItem,
		openReceipt,
		card,
		itemMenu,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		api.mockFirst("receiptItems.remove", () => undefined);
		const { receipt, item } = await mockItem({ consumers: 0 });
		await openReceipt(receipt);
		await itemMenu.press("Enter");
		await snapshotQueries(async () => {
			await card
				.page()
				.getByRole("menuitem", { name: "Remove item" })
				.press("Enter");
			await awaitCacheKey("receiptItems.remove", {
				success: 1,
				input: { id: item.id },
			});
		});
		await expect(card).not.toBeAttached();
	});

	test("pending / error", async ({
		api,
		mockItem,
		openReceipt,
		card,
		itemMenu,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
	}) => {
		const requestReceived = api.createPause();
		const pause = api.createPause();
		const mockErrorMessage = `Mock "receiptItems.remove" error`;
		api.mockFirst("receiptItems.remove", async () => {
			requestReceived.resolve();
			await pause.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
		});
		const { receipt, item } = await mockItem({ consumers: 0 });
		await openReceipt(receipt);
		await itemMenu.click();
		const input = { id: item.id };
		await snapshotQueries(
			async () => {
				await card.page().getByText("Remove item").click();
				await awaitCacheKey("receiptItems.remove", { input, pending: 1 });
				await requestReceived.promise;
			},
			{ name: "pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptItems.remove", { input, error: 1 });
				await verifyToastTexts(`Error removing item: ${mockErrorMessage}`);
			},
			{ name: "error" },
		);
		await expect(card).toBeVisible();
	});
});
