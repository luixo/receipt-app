import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";
import { expectDate, fillDate } from "~tests/frontend/utils/date-input";

import { test } from "./utils";

test("Issued date ignores unchanged values, rolls back on error and saves on retry", async ({
	api,
	page,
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
	const dateInput = page.getByRole("group", { name: "Date", exact: true });
	const nextDate = receipt.issued.subtract({ days: 3 });
	await expectDate(dateInput, receipt.issued);
	await snapshotQueries(
		async () => {
			await fillDate(dateInput, receipt.issued);
			await expectDate(dateInput, receipt.issued);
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
			await fillDate(dateInput, nextDate);
			await awaitCacheKey("receipts.update", { pending: 1 });
			await expect(dateInput).toBeDisabled();
			await expectDate(dateInput, nextDate);
		},
		{ name: "pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receipts.update", { error: 1 });
			await verifyToastTexts(`Error updating receipt: ${message}`);
			await expectDate(dateInput, receipt.issued);
			await expect(dateInput).toBeEnabled();
		},
		{ name: "rollback" },
	);
	api.mockFirst("receipts.update", undefined);
	await snapshotQueries(
		async () => {
			await fillDate(dateInput, nextDate);
			await awaitCacheKey("receipts.update");
			await expectDate(dateInput, nextDate);
			await expect(dateInput).toBeEnabled();
		},
		{ name: "success" },
	);
});
