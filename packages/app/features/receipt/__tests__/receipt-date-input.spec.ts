import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("Issued date ignores unchanged values, rolls back on error and saves on retry", async ({
	api,
	dateInput,
	expectDate,
	fillDate,
	mockReceipt,
	openReceipt,
	snapshotQueries,
	awaitCacheKey,
	verifyToastTexts,
}) => {
	const { receipt } = await mockReceipt({
		generateReceiptItems: () => [],
		generatePeers: () => [],
	});
	await openReceipt(receipt);
	const nextDate = receipt.issued.subtract({ days: 3 });
	const dateField = dateInput();
	await expectDate(dateField, receipt.issued);
	await snapshotQueries(
		async () => {
			await fillDate(dateField, receipt.issued);
			await expectDate(dateField, receipt.issued);
		},
		{ name: "unchanged" },
	);

	const pause = api.createPause();
	const message = `Mock "receipts.update" error`;
	api.mockFirst("receipts.update", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message });
	});
	await snapshotQueries(
		async () => {
			await fillDate(dateField, nextDate);
			await awaitCacheKey("receipts.update", { pending: 1 });
			await expect(dateField).toBeDisabled();
			await expectDate(dateField, nextDate);
		},
		{ name: "pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receipts.update", { error: 1 });
			await verifyToastTexts(`Error updating receipt: ${message}`);
			await expectDate(dateField, receipt.issued);
			await expect(dateField).toBeEnabled();
		},
		{ name: "rollback" },
	);
	api.mockFirst("receipts.update", undefined);
	await snapshotQueries(
		async () => {
			await fillDate(dateField, nextDate);
			await awaitCacheKey("receipts.update");
			await expectDate(dateField, nextDate);
			await expect(dateField).toBeEnabled();
		},
		{ name: "success" },
	);
});
