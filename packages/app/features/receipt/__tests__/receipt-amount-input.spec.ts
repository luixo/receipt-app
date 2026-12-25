import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";

import { test as currenciesPickerTest } from "~app/components/app/__tests__/currencies-picker.utils";
import { test as localTest } from "~app/features/receipt-components/__tests__/receipt-item.utils";
import { formatCurrency, getCurrencySymbol } from "~app/utils/currency";
import { lineTotal } from "~app/utils/money";
import { localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import {
	defaultGenerateReceiptBase,
	defaultGenerateReceiptItems,
} from "~tests/frontend/generators/receipts";

const test = mergeTests(localTest, currenciesPickerTest);

test("A guest cannot change currency, edit metadata or remove the receipt", async ({
	page,
	dateInput,
	icon,
	mockItem,
	openReceipt,
	currenciesPicker,
}) => {
	const { receipt } = await mockItem({ role: "viewer" });
	await openReceipt(receipt);
	await expect(page.getByRole("heading", { name: receipt.name })).toBeVisible();
	await expect(icon("pencil")).toBeHidden();
	await expect(
		page.getByTestId("header-aside").getByRole("button"),
	).toBeHidden();
	await expect(dateInput()).toBeDisabled();
	await page
		.getByText(getCurrencySymbol(localSettings.locale, receipt.currencyCode), {
			exact: true,
		})
		.first()
		.click();
	await expect(currenciesPicker).toBeHidden();
});

test("A currency rollback keeps an earlier quantity rollback", async ({
	api,
	page,
	card,
	mockItem,
	openReceipt,
	itemQuantity,
	itemPrice,
	currencyButton,
	awaitCacheKey,
}) => {
	const { receipt, item } = await mockItem({ currencyCode: "USD" });
	const quantity = api.createPause();
	const currency = api.createPause();
	api.mockFirst("receiptItems.update", async () => {
		await quantity.promise;
		throw new TRPCError({ code: "FORBIDDEN" });
	});
	api.mockFirst("receipts.update", async () => {
		await currency.promise;
		throw new TRPCError({ code: "FORBIDDEN" });
	});
	await openReceipt(receipt);
	await itemQuantity.fill("5");
	await itemQuantity.press("Tab");
	await awaitCacheKey("receiptItems.update", { pending: 1 });
	await page.getByText("$", { exact: true }).first().click();
	await currencyButton("BHD").click();
	await awaitCacheKey("receipts.update", { pending: 1 });
	await expect(itemPrice).toBeDisabled();
	quantity.resolve();
	await awaitCacheKey("receiptItems.update", { error: 1 });
	currency.resolve();
	await awaitCacheKey("receipts.update", { error: 1 });
	await expect(itemPrice).toBeEnabled();
	await expect(
		card.getByText(
			formatCurrency(localSettings.locale, "USD", lineTotal(item)),
		),
	).toBeVisible();
});

test("Rounded total stays fixed through currency selection, rollback and retry", async ({
	api,
	page,
	mockReceipt,
	openReceipt,
	currenciesPicker,
	currencyButton,
	snapshotQueries,
	awaitCacheKey,
	verifyToastTexts,
}) => {
	const { receipt } = await mockReceipt({
		generatePeers: () => [],
		generateReceiptBase: (opts) => ({
			...defaultGenerateReceiptBase(opts),
			currencyCode: "USD",
		}),
		generateReceiptItems: (opts) =>
			defaultGenerateReceiptItems(opts)
				.slice(0, 2)
				.map((item, index) => ({
					...item,
					price: index === 0 ? 10n : 20n,
					quantity: index === 0 ? 3 : 2,
				})),
	});
	await openReceipt(receipt);
	const total = page.getByText("0.7", { exact: true });
	// The receipt total precedes the individual item prices.
	const symbol = (code: string) =>
		page
			.getByText(getCurrencySymbol(localSettings.locale, code), {
				exact: true,
			})
			.first();
	await expect(total).toBeVisible();
	await snapshotQueries(
		async () => {
			await symbol("USD").click();
			await awaitCacheKey("currency.top");
			await currencyButton("USD").click();
			await expect(currenciesPicker).toBeHidden();
		},
		{ name: "unchanged" },
	);

	const pause = api.createPause();
	const message = `Mock "receipts.update" error`;
	api.mockFirst("receipts.update", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message });
	});
	await symbol("USD").click();
	await snapshotQueries(
		async () => {
			await currencyButton("BHD").click();
			await awaitCacheKey("receipts.update", { pending: 1 });
			await expect(currenciesPicker).toBeHidden();
			await expect(total).toBeVisible();
			await symbol("BHD").click();
			await expect(currenciesPicker).toBeHidden();
		},
		{ name: "pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receipts.update", { error: 1 });
			await verifyToastTexts(`Error updating receipt: ${message}`);
			await expect(symbol("USD")).toBeVisible();
			await expect(total).toBeVisible();
		},
		{ name: "rollback" },
	);
	api.mockFirst("receipts.update", undefined);
	await symbol("USD").click();
	await snapshotQueries(
		async () => {
			await currencyButton("BHD").click();
			await awaitCacheKey("receipts.update");
			await expect(currenciesPicker).toBeHidden();
			await expect(symbol("BHD")).toBeVisible();
			await expect(total).toBeVisible();
		},
		{ name: "success" },
	);
});
