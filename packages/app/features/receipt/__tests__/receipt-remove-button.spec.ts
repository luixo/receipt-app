import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";

import { test } from "./receipt-remove-button.utils";

test("Empty receipt skips confirmation and restores editing on failure", async ({
	api,
	page,
	icon,
	mockReceipt,
	openReceipt,
	removalTrigger,
	removeAction,
	removeDialog,
	snapshotQueries,
	awaitCacheKey,
	verifyToastTexts,
}) => {
	const { receipt } = await mockReceipt({
		generatePeers: () => [],
		generateReceiptItems: () => [],
	});
	const pause = api.createPause();
	const message = `Mock "receipts.remove" error`;
	api.mockFirst("receipts.remove", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message });
	});
	await openReceipt(receipt);
	const date = page.getByRole("group", { name: "Date", exact: true });
	await snapshotQueries(
		async () => {
			await removalTrigger.click();
			await removeAction.click();
			await awaitCacheKey("receipts.remove", { pending: 1 });
			await expect(removeDialog).toBeHidden();
			await expect(removalTrigger).toBeDisabled();
			await expect(date).toBeDisabled();
			await expect(icon("pencil")).toBeHidden();
			await verifyToastTexts("Removing receipt..");
		},
		{ name: "pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receipts.remove", { error: 1 });
			await verifyToastTexts(`Error removing receipt: ${message}`);
			await page.expectUrl({ to: "/receipts/$id", params: { id: receipt.id } });
			await expect(date).toBeEnabled();
			await expect(removalTrigger).toBeEnabled();
			await expect(icon("pencil")).toBeVisible();
		},
		{ name: "rollback" },
	);
	api.mockFirst("receipts.remove", undefined);
	api.mockFirst("receipts.getPaged", { count: 0, cursor: 0, items: [] });
	await snapshotQueries(
		async () => {
			await removalTrigger.click();
			await removeAction.click();
			await awaitCacheKey("receipts.remove");
			await page.expectUrl({ to: "/receipts" });
			await awaitCacheKey("receipts.getPaged");
			await verifyToastTexts("Receipt removed");
		},
		{ name: "success" },
	);
});

test("Populated receipt can be cancelled, then confirmed to return to receipts", async ({
	api,
	page,
	openPopulatedReceipt,
	removalTrigger,
	removeAction,
	removeDialog,
	snapshotQueries,
	awaitCacheKey,
	verifyToastTexts,
}) => {
	await openPopulatedReceipt();
	await removalTrigger.press("Enter");
	await snapshotQueries(async () => {
		await removeAction.press("Enter");
		await expect(removeDialog).toContainText(
			"This will remove receipt forever",
		);
		await removeDialog.getByRole("button", { name: "No" }).click();
		await expect(removeDialog).toBeHidden();
		await expect(removalTrigger).toBeEnabled();
	});
	api.mockFirst("receipts.remove", undefined);
	api.mockFirst("receipts.getPaged", { count: 0, cursor: 0, items: [] });
	await removalTrigger.click();
	await removeAction.click();
	await snapshotQueries(
		async () => {
			await removeDialog.getByRole("button", { name: "Yes" }).click();
			await awaitCacheKey("receipts.remove");
			await page.expectUrl({ to: "/receipts" });
			await awaitCacheKey("receipts.getPaged");
			await verifyToastTexts("Receipt removed");
		},
		{ name: "confirmed" },
	);
});
