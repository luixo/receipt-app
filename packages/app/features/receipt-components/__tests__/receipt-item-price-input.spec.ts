import { TRPCError } from "@trpc/server";

import { formatCurrency } from "~app/utils/currency";
import { lineTotal, majorText } from "~app/utils/money";
import { localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";

import { test } from "./receipt-item.utils";

test("A pasted thousands separator preserves the saved price", async ({
	api,
	mockItem,
	openReceipt,
	itemPrice,
	page,
	awaitCacheKey,
}) => {
	const { receipt, item } = await mockItem({ currencyCode: "USD" });
	api.mockFirst("receiptItems.update", undefined);
	await openReceipt(receipt);
	await page.context().grantPermissions(["clipboard-write", "clipboard-read"]);
	await page.evaluate(() => navigator.clipboard.writeText("1,000"));
	await itemPrice.selectText();
	await itemPrice.press("ControlOrMeta+v");
	await itemPrice.press("Tab");
	await awaitCacheKey("receiptItems.update", {
		success: 1,
		input: {
			id: item.id,
			update: {
				type: "price",
				currencyCode: receipt.currencyCode,
				price: 100_000n,
			},
		},
	});
	await expect(itemPrice).toHaveValue("1,000");
});

test("Price input", async ({
	api,
	faker,
	mockItem,
	openReceipt,
	card,
	itemPrice,
	awaitCacheKey,
	snapshotQueries,
}) => {
	api.mockFirst("receiptItems.update", () => undefined);
	const { receipt, item } = await mockItem({ currencyCode: "BHD" });
	await openReceipt(receipt);
	await itemPrice.fill("0");
	await itemPrice.press("Tab");
	// Always exercise the third decimal place.
	const nextPrice =
		BigInt(faker.number.int({ min: 2100, max: 2999 })) * 10n + 5n;
	await snapshotQueries(async () => {
		await itemPrice.fill(majorText(nextPrice, receipt.currencyCode));
		await itemPrice.press("Tab");
		await awaitCacheKey("receiptItems.update", {
			success: 1,
			input: {
				id: item.id,
				update: {
					type: "price",
					currencyCode: receipt.currencyCode,
					price: nextPrice,
				},
			},
		});
	});
	await expect(
		card.getByText(
			formatCurrency(
				localSettings.locale,
				receipt.currencyCode,
				nextPrice * BigInt(item.quantity),
			),
		),
	).toBeVisible();
});

test("Price update rolls back after a pending failure", async ({
	api,
	page,
	mockItem,
	openReceipt,
	card,
	itemPrice,
	awaitCacheKey,
	snapshotQueries,
	verifyToastTexts,
}) => {
	const requestReceived = api.createPause();
	const pause = api.createPause();
	const mockErrorMessage = `Mock "receiptItems.update" error`;
	api.mockFirst("receiptItems.update", async () => {
		requestReceived.resolve();
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
	});
	const { receipt, item } = await mockItem({ currencyCode: "CLF" });
	await openReceipt(receipt);
	const input = {
		id: item.id,
		update: {
			type: "price" as const,
			currencyCode: receipt.currencyCode,
			price: 9_007_199_254_740_993n,
		},
	};
	await snapshotQueries(
		async () => {
			await itemPrice.fill("900719925474.0993");
			await itemPrice.press("Tab");
			await awaitCacheKey("receiptItems.update", { input, pending: 1 });
			await requestReceived.promise;
			await page.getByText("CLF", { exact: true }).first().click();
			await expect(page.getByTestId("currencies-picker")).toBeHidden();
		},
		{ name: "pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receiptItems.update", { input, error: 1 });
			await verifyToastTexts(`Error updating item: ${mockErrorMessage}`);
		},
		{ name: "error" },
	);
	await expect(
		card.getByText(
			formatCurrency(
				localSettings.locale,
				receipt.currencyCode,
				lineTotal(item),
			),
		),
	).toBeVisible();
});
