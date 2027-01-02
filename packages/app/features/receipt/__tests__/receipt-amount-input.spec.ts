import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";

import { test as currenciesPickerTest } from "~app/components/app/__tests__/currencies-picker.utils";
import {
	getItemNameInput,
	getItemPriceInput,
	test as localTest,
} from "~app/features/receipt-components/__tests__/receipt-item.utils";
import { getCurrencySymbol } from "~app/utils/currency";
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

for (const [action, mutation] of [
	["price", "receiptItems.update"],
	["add", "receiptItems.add"],
	["remove", "receiptItems.remove"],
	["name", "receiptItems.update"],
] as const) {
	test(`Currency selection while an item change is pending: ${action}`, async ({
		api,
		page,
		mockItem,
		openReceipt,
		itemPrice,
		itemName,
		itemMenu,
		currenciesPicker,
		awaitCacheKey,
	}) => {
		const { receipt } = await mockItem({ consumers: 0 });
		const pause = api.createPause();
		api.mockFirst(mutation, async () => {
			await pause.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: "Edit rejected" });
		});
		await openReceipt(receipt);
		const symbol = page
			.getByText(
				getCurrencySymbol(localSettings.locale, receipt.currencyCode),
				{
					exact: true,
				},
			)
			.first();
		const edit = {
			add: async () => {
				await page.getByRole("button", { name: "Item", exact: true }).click();
				const form = page.getByRole("form", { name: "Add receipt item" });
				await getItemNameInput(form).fill("Coffee");
				await getItemPriceInput(form).fill("12");
				await getItemPriceInput(form).press("Tab");
				await form.getByRole("button", { name: /Save/ }).click();
			},
			remove: async () => {
				await itemMenu.press("Enter");
				await page
					.getByRole("menuitem", { name: "Remove item" })
					.press("Enter");
			},
			price: async () => {
				await itemPrice.fill("99");
				await itemPrice.press("Tab");
			},
			name: async () => {
				await itemName.fill("Coffee");
				await itemName.press("Tab");
			},
		};
		try {
			await edit[action]();
			await awaitCacheKey(mutation, { pending: 1 });
			await symbol.click();
			await expect(currenciesPicker).toBeVisible({
				visible: action === "name",
			});
			await page.keyboard.press("Escape");
		} finally {
			pause.resolve();
		}
		await awaitCacheKey(mutation, { error: 1 });
		await symbol.click();
		await expect(currenciesPicker).toBeVisible();
	});
}

test("A failed currency edit restores exact prices after rounding per unit", async ({
	api,
	page,
	mockReceipt,
	openReceipt,
	currencyButton,
	itemPrice,
	itemName,
	itemQuantity,
	itemMenu,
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
				.slice(0, 1)
				.map((item) => ({ ...item, price: 150n, quantity: 3 })),
	});
	const pause = api.createPause();
	api.mockFirst("receipts.update", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: "Edit rejected" });
	});
	await openReceipt(receipt);
	const total = page.getByText("4.50", { exact: true });
	await expect(total).toBeVisible();
	const originalPrice = await itemPrice.inputValue();
	await page.getByRole("button", { name: "Item", exact: true }).click();
	const draft = getItemPriceInput(
		page.getByRole("form", { name: "Add receipt item" }),
	);
	await draft.fill("1.49");
	await draft.press("Tab");
	await page
		.getByText(getCurrencySymbol(localSettings.locale, "USD"), { exact: true })
		.first()
		.click();
	await currencyButton("JPY").click();
	await expect(page.getByText("6", { exact: true }).first()).toBeVisible();
	await expect(draft).toBeDisabled();
	await expect(itemPrice).toBeDisabled();
	await expect(itemMenu).toBeDisabled();
	await expect(itemQuantity).toBeEditable();
	api.mockFirst("receiptItems.update", undefined);
	await itemName.fill("Coffee");
	await itemName.press("Tab");
	await awaitCacheKey("receiptItems.update");
	pause.resolve();
	await verifyToastTexts("Error updating receipt: Edit rejected");
	await expect(total).toBeVisible();
	await expect(draft).toHaveValue("1.49");
	await expect(itemPrice).toBeEditable();
	await expect(itemPrice).toHaveValue(originalPrice);
	await expect(itemMenu).toBeEnabled();
	await expect(itemName).toHaveValue("Coffee");

	api.mockFirst("receipts.update", undefined);
	await page
		.getByText(getCurrencySymbol(localSettings.locale, "USD"), { exact: true })
		.first()
		.click();
	await currencyButton("EUR").click();
	await expect(draft).toBeEnabled();
	await expect(draft).toHaveValue("0");
	await expect(total).toBeVisible();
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
	const total = page.getByText("0.70", { exact: true });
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
			await currencyButton("EUR").click();
			await awaitCacheKey("receipts.update", { pending: 1 });
			await expect(currenciesPicker).toBeHidden();
			await expect(
				page.getByRole("button", { name: "Item", exact: true }),
			).toBeDisabled();
			await expect(total).toBeVisible();
			await symbol("EUR").click();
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
			await currencyButton("EUR").click();
			await awaitCacheKey("receipts.update");
			await expect(currenciesPicker).toBeHidden();
			await expect(symbol("EUR")).toBeVisible();
			await expect(total).toBeVisible();
		},
		{ name: "success" },
	);
});
