import { TRPCError } from "@trpc/server";

import { localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

const format = (date: Temporal.PlainDate) =>
	date.toLocaleString(localSettings.locale, { dateStyle: "medium" });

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
	const dateInput = page.getByRole("textbox", { name: "Date" });
	const nextDate = receipt.issued.subtract({ days: 3 });
	await expect(dateInput).toHaveValue(format(receipt.issued));
	await snapshotQueries(
		async () => {
			await dateInput.fill(receipt.issued.toString());
			await expect(dateInput).toHaveValue(format(receipt.issued));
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
			await dateInput.fill(nextDate.toString());
			await awaitCacheKey("receipts.update", { pending: 1 });
			await expect(dateInput).toBeDisabled();
			await expect(dateInput).toHaveValue(format(nextDate));
		},
		{ name: "pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receipts.update", { error: 1 });
			await verifyToastTexts(`Error updating receipt: ${message}`);
			await expect(dateInput).toHaveValue(format(receipt.issued));
			await expect(dateInput).toBeEnabled();
		},
		{ name: "rollback" },
	);
	api.mockFirst("receipts.update", undefined);
	await snapshotQueries(
		async () => {
			await dateInput.fill(nextDate.toString());
			await awaitCacheKey("receipts.update");
			await expect(dateInput).toHaveValue(format(nextDate));
			await expect(dateInput).toBeEnabled();
		},
		{ name: "success" },
	);
});
