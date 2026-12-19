import { TRPCError } from "@trpc/server";

import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateReceiptBase } from "~tests/frontend/generators/receipts";

import { test } from "./receipt-name-input.utils";

test("A long receipt name leaves the header actions visible on a narrow screen", async ({
	page,
	mockReceipt,
	openReceipt,
	icon,
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const { receipt } = await mockReceipt({
		generateReceiptBase: (options) => ({
			...defaultGenerateReceiptBase(options),
			name: "Dinner".repeat(10),
		}),
		generatePeers: () => [],
		generateReceiptItems: () => [],
	});
	await openReceipt(receipt);
	await expect(
		page.getByRole("heading", { name: receipt.name }),
	).toBeInViewport({ ratio: 1 });
	await expect(icon("pencil")).toBeInViewport({ ratio: 1 });
	await expect(
		page.getByTestId("header-aside").getByRole("button"),
	).toBeInViewport({ ratio: 1 });
});

test("Validates name length and closes without saving an unchanged name", async ({
	page,
	openNameEditor,
	nameInput,
	saveNameButton,
	snapshotQueries,
}) => {
	await openNameEditor();
	const name = await nameInput.inputValue();
	await nameInput.fill("A");
	await expect(saveNameButton).toBeDisabled();
	await expect(
		page.getByText("Minimal length for receipt name is 2"),
	).toBeVisible();
	await nameInput.fill("AB");
	await expect(saveNameButton).toBeEnabled();
	await nameInput.fill("A".repeat(256));
	await expect(saveNameButton).toBeDisabled();
	await expect(
		page.getByText("Maximum length for receipt name is 255"),
	).toBeVisible();
	await nameInput.fill("A".repeat(255));
	await expect(saveNameButton).toBeEnabled();
	await snapshotQueries(async () => {
		await nameInput.fill(name);
		await saveNameButton.click();
		await expect(page.getByRole("heading", { name })).toBeVisible();
	});
});

test("Rolls back a failed rename and saves the retry", async ({
	api,
	page,
	openNameEditor,
	nameInput,
	saveNameButton,
	withLoader,
	snapshotQueries,
	awaitCacheKey,
	verifyToastTexts,
}) => {
	await openNameEditor();
	const pause = api.createPause();
	const message = `Mock "receipts.update" error`;
	api.mockFirst("receipts.update", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message });
	});
	await nameInput.fill("Dinner");
	await snapshotQueries(
		async () => {
			await saveNameButton.click();
			await awaitCacheKey("receipts.update", { pending: 1 });
			await expect(withLoader(saveNameButton)).toBeDisabled();
			await expect(nameInput).toBeDisabled();
		},
		{ name: "pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receipts.update", { error: 1 });
			await verifyToastTexts(`Error updating receipt: ${message}`);
			await expect(nameInput).toHaveValue("Dinner");
			await expect(saveNameButton).toBeEnabled();
		},
		{ name: "rollback" },
	);
	api.mockFirst("receipts.update", undefined);
	await snapshotQueries(
		async () => {
			await saveNameButton.click();
			await awaitCacheKey("receipts.update");
			await expect(nameInput).toBeHidden();
			await expect(page.getByRole("heading", { name: "Dinner" })).toBeVisible();
		},
		{ name: "success" },
	);
});
