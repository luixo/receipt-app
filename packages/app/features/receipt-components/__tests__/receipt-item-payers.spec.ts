import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { expect } from "~tests/frontend/fixtures";

import { test } from "./receipt-item.utils";

test.describe(`"receiptItemPayers.remove" mutation`, () => {
	test("Opening an item with two payers preserves both payments", async ({
		api,
		mockItem,
		openReceipt,
		itemPayers,
	}) => {
		api.mockFirst("receiptItemPayers.remove", undefined);
		const { receipt, item } = await mockItem({ payers: 2 });
		expect(item.payers).toHaveLength(2);
		await openReceipt(receipt);
		await expect(itemPayers).toBeVisible();
		const actions = await api.getActions();
		const removals = actions.filter(
			([, key]) => key === "receiptItemPayers.remove",
		);
		expect(removals).toEqual([]);
		await expect(itemPayers.getByTestId("user-avatar")).toHaveCount(2);
	});

	test("Deselecting one of two payers keeps the other payment", async ({
		api,
		mockItem,
		openReceipt,
		itemPayers,
		page,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		api.mockFirst("receiptItemPayers.remove", undefined);
		const { receipt, item, peers } = await mockItem({ payers: 2 });
		const [removed, remaining] = peers;
		assert.ok(removed && remaining);
		await openReceipt(receipt);
		await itemPayers.click();
		await snapshotQueries(async () => {
			await page
				.getByRole("option", { name: removed.name, exact: true })
				.click();
			await awaitCacheKey("receiptItemPayers.remove", {
				input: { itemId: item.id, peerId: removed.id },
				success: 1,
			});
		});
		await expect(itemPayers).toContainText(remaining.name);
		await expect(itemPayers).not.toContainText(removed.name);
	});

	test("Choosing the owner clears both explicit payers", async ({
		api,
		mockItem,
		openReceipt,
		itemPayers,
		page,
		awaitCacheKey,
	}) => {
		api.mockFirst("receiptItemPayers.remove", undefined);
		const { receipt, item } = await mockItem({ payers: 2 });
		await openReceipt(receipt);
		await itemPayers.click();
		const owner = page.getByRole("option", { name: /@/ });
		const ownerName = await owner.textContent();
		assert.ok(ownerName);
		await owner.click();
		for (const { peerId } of item.payers) {
			await awaitCacheKey("receiptItemPayers.remove", {
				input: { itemId: item.id, peerId },
				success: 1,
			});
		}
		await expect(itemPayers).toContainText(ownerName);
	});

	test("Replacing the payer removes the previous payment", async ({
		api,
		mockItem,
		openReceipt,
		itemPayers,
		page,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		api.mockFirst("receiptItemPayers.remove", undefined);
		api.mockFirst("receiptItemPayers.add", {
			createdAt: Temporal.Now.zonedDateTimeISO(),
		});
		const { receipt, item, peers } = await mockItem({ payers: 1 });
		const [removed, replacement] = peers;
		assert.ok(removed && replacement);
		const input = { itemId: item.id, peerId: removed.id };
		await openReceipt(receipt);
		await expect(itemPayers).toContainText(removed.name);
		await itemPayers.click();
		await snapshotQueries(async () => {
			await page
				.getByRole("option", { name: replacement.name, exact: true })
				.click();
			await awaitCacheKey("receiptItemPayers.remove", { input, success: 1 });
			await awaitCacheKey("receiptItemPayers.add", {
				input: { itemId: item.id, peerId: replacement.id, part: 1 },
				success: 1,
			});
		});
		await expect(itemPayers).toContainText(replacement.name);
		await expect(itemPayers).not.toContainText(removed.name);
	});

	test("Failed last payer removal restores the explicit payer", async ({
		api,
		mockItem,
		openReceipt,
		itemPayers,
		page,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
	}) => {
		const pause = api.createPause();
		const requestReceived = api.createPause();
		const mockErrorMessage = `Mock "receiptItemPayers.remove" error`;
		api.mockFirst("receiptItemPayers.remove", async () => {
			requestReceived.resolve();
			await pause.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
		});
		const { receipt, item, peers } = await mockItem({ payers: 1 });
		const [payer] = peers;
		assert.ok(payer);
		const input = { itemId: item.id, peerId: payer.id };
		await openReceipt(receipt);
		await expect(itemPayers).toContainText(payer.name);
		await itemPayers.click();
		const owner = page.getByRole("option", { name: /@/ });
		const ownerName = await owner.textContent();
		assert.ok(ownerName);
		await snapshotQueries(
			async () => {
				await owner.click();
				await awaitCacheKey("receiptItemPayers.remove", { input, pending: 1 });
				await requestReceived.promise;
				await expect(itemPayers).toBeDisabled();
				await expect(itemPayers).toContainText(ownerName);
			},
			{ name: "pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptItemPayers.remove", { input, error: 1 });
				await verifyToastTexts(`Error removing payer: ${mockErrorMessage}`);
				await expect(itemPayers).toBeEnabled();
				await expect(itemPayers).toContainText(payer.name);
			},
			{ name: "error" },
		);
	});
});

test.describe(`"receiptItemPayers.add" mutation`, () => {
	test("success", async ({
		api,
		mockItem,
		openReceipt,
		itemPayers,
		awaitCacheKey,
		snapshotQueries,
		page,
	}) => {
		api.mockFirst("receiptItemPayers.add", () => ({
			createdAt: Temporal.Now.zonedDateTimeISO(),
		}));
		const { receipt, item, peers } = await mockItem({ payers: 0 });
		const [payer] = peers;
		assert.ok(payer);
		await openReceipt(receipt);
		await itemPayers.click();
		await snapshotQueries(async () => {
			await page.getByRole("option", { name: payer.name, exact: true }).click();
			await awaitCacheKey("receiptItemPayers.add", {
				success: 1,
				input: { itemId: item.id, peerId: payer.id, part: 1 },
			});
		});
	});

	test("pending / error", async ({
		api,
		mockItem,
		openReceipt,
		itemPayers,
		page,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
	}) => {
		const requestReceived = api.createPause();
		const pause = api.createPause();
		const mockErrorMessage = `Mock "receiptItemPayers.add" error`;
		api.mockFirst("receiptItemPayers.add", async () => {
			requestReceived.resolve();
			await pause.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
		});
		const { receipt, item, peers } = await mockItem({ payers: 0 });
		const [, payer] = peers;
		assert.ok(payer);
		await openReceipt(receipt);
		await itemPayers.click();
		const input = { itemId: item.id, peerId: payer.id, part: 1 };
		await snapshotQueries(
			async () => {
				await page
					.getByRole("option", { name: payer.name, exact: true })
					.click();
				await awaitCacheKey("receiptItemPayers.add", { input, pending: 1 });
				await requestReceived.promise;
				await expect(itemPayers).toBeDisabled();
			},
			{ name: "pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptItemPayers.add", { input, error: 1 });
				await verifyToastTexts(`Error adding payer: ${mockErrorMessage}`);
				await expect(itemPayers).toBeEnabled();
			},
			{ name: "error" },
		);
	});
});
