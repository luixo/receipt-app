import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { test } from "./receipt-item.utils";

test.describe(`"receiptItemPayers.add" mutation`, () => {
	test("success", async ({
		api,
		mockItem,
		openReceipt,
		itemPayers,
		awaitCacheKey,
		snapshotQueries,
		modal,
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
			await modal()
				.getByRole("option", { name: `avatar ${payer.name}` })
				.click();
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
		modal,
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
				await modal()
					.getByRole("option", { name: `avatar ${payer.name}` })
					.click();
				await awaitCacheKey("receiptItemPayers.add", { input, pending: 1 });
				await requestReceived.promise;
			},
			{ name: "pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptItemPayers.add", { input, error: 1 });
				await verifyToastTexts(`Error adding payer: ${mockErrorMessage}`);
			},
			{ name: "error" },
		);
	});
});
