import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";

import { test } from "./receipt-item.utils";

test.describe(`"receiptItemConsumers.add" mutation`, () => {
	test("success", async ({
		api,
		mockItem,
		openReceipt,
		itemConsumers,
		awaitCacheKey,
		snapshotQueries,
		page,
	}) => {
		api.mockFirst("receiptItemConsumers.add", () => ({
			createdAt: fixedTime,
		}));
		const { receipt, item, peers } = await mockItem({
			consumers: 1,
		});
		const [consumer] = peers;
		assert.ok(consumer);
		await openReceipt(receipt);
		await itemConsumers.click();
		await snapshotQueries(async () => {
			await page
				.getByRole("option", { name: consumer.name, exact: true })
				.click();
			await awaitCacheKey("receiptItemConsumers.add", {
				success: 1,
				input: { itemId: item.id, peerId: consumer.id, part: 1 },
			});
		});
		await expect(itemConsumers).toBeVisible();
	});

	test("pending / error", async ({
		api,
		mockItem,
		openReceipt,
		itemConsumers,
		page,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
	}) => {
		const requestReceived = api.createPause();
		const pause = api.createPause();
		const mockErrorMessage = `Mock "receiptItemConsumers.add" error`;
		api.mockFirst("receiptItemConsumers.add", async () => {
			requestReceived.resolve();
			await pause.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
		});
		const { receipt, item, peers } = await mockItem({
			consumers: 1,
		});
		const [consumer] = peers;
		assert.ok(consumer);
		await openReceipt(receipt);
		await itemConsumers.click();
		const input = { itemId: item.id, peerId: consumer.id, part: 1 };
		await snapshotQueries(
			async () => {
				await page
					.getByRole("option", { name: consumer.name, exact: true })
					.click();
				await awaitCacheKey("receiptItemConsumers.add", { input, pending: 1 });
				await requestReceived.promise;
			},
			{ name: "pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptItemConsumers.add", { input, error: 1 });
				await verifyToastTexts(`Error adding consumer: ${mockErrorMessage}`);
			},
			{ name: "error" },
		);
	});
});
