import { TRPCError } from "@trpc/server";

import { formatCurrency } from "~app/utils/currency";
import { localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";

import { test } from "./receipt-item.utils";

for (const locale of ["en-US", "de-DE"]) {
	test.describe(`Price input in ${locale}`, () => {
		test.use({ locale });

		test("Typing a grouped price preserves the saved amount", async ({
			api,
			mockItem,
			openReceipt,
			itemPrice,
			awaitCacheKey,
		}) => {
			const { receipt, item } = await mockItem();
			api.mockFirst("receiptItems.update", undefined);
			await openReceipt(receipt);
			for (const price of [1234.56, 1234]) {
				const text = new Intl.NumberFormat(locale).format(price);
				await itemPrice.selectText();
				await itemPrice.pressSequentially(text);
				await itemPrice.press("Tab");
				await awaitCacheKey("receiptItems.update", {
					success: 1,
					input: { id: item.id, update: { type: "price", price } },
				});
				await expect(itemPrice).toHaveValue(text);
			}
			await itemPrice.selectText();
			await itemPrice.press("ArrowRight");
			await itemPrice.press("Backspace");
			await itemPrice.press("Tab");
			await awaitCacheKey("receiptItems.update", {
				success: 1,
				input: { id: item.id, update: { type: "price", price: 123 } },
			});
		});
	});
}

test("A pasted thousands separator preserves the saved price", async ({
	api,
	mockItem,
	openReceipt,
	itemPrice,
	page,
	awaitCacheKey,
}) => {
	const { receipt, item } = await mockItem();
	api.mockFirst("receiptItems.update", undefined);
	await openReceipt(receipt);
	await page.context().grantPermissions(["clipboard-write", "clipboard-read"]);
	await page.evaluate(() => navigator.clipboard.writeText("1,000"));
	await itemPrice.selectText();
	await itemPrice.press("ControlOrMeta+v");
	await itemPrice.press("Tab");
	await awaitCacheKey("receiptItems.update", {
		success: 1,
		input: { id: item.id, update: { type: "price", price: 1000 } },
	});
	await expect(itemPrice).toHaveValue("1,000");
});

test("Price input", async ({
	api,
	mockItem,
	openReceipt,
	card,
	itemPrice,
	awaitCacheKey,
	snapshotQueries,
	faker,
}) => {
	api.mockFirst("receiptItems.update", () => undefined);
	const { receipt, item } = await mockItem();
	await openReceipt(receipt);
	await itemPrice.fill("0");
	await itemPrice.press("Tab");
	const nextPrice = faker.number.float({ min: 21, max: 30, fractionDigits: 2 });
	await snapshotQueries(async () => {
		await itemPrice.fill(nextPrice.toFixed(2));
		await itemPrice.press("Tab");
		await awaitCacheKey("receiptItems.update", {
			success: 1,
			input: { id: item.id, update: { type: "price", price: nextPrice } },
		});
	});
	await expect(
		card.getByText(
			formatCurrency(
				localSettings.locale,
				receipt.currencyCode,
				nextPrice * item.quantity,
			),
		),
	).toBeVisible();
});

test("Price update rolls back after a pending failure", async ({
	api,
	mockItem,
	openReceipt,
	card,
	itemPrice,
	awaitCacheKey,
	snapshotQueries,
	verifyToastTexts,
	faker,
}) => {
	const requestReceived = api.createPause();
	const pause = api.createPause();
	const mockErrorMessage = `Mock "receiptItems.update" error`;
	api.mockFirst("receiptItems.update", async () => {
		requestReceived.resolve();
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
	});
	const { receipt, item } = await mockItem();
	await openReceipt(receipt);
	const nextPrice = faker.number.float({ min: 21, max: 30, fractionDigits: 2 });
	const input = {
		id: item.id,
		update: { type: "price" as const, price: nextPrice },
	};
	await snapshotQueries(
		async () => {
			await itemPrice.fill(nextPrice.toFixed(2));
			await itemPrice.press("Tab");
			await awaitCacheKey("receiptItems.update", { input, pending: 1 });
			await requestReceived.promise;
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
				item.price * item.quantity,
			),
		),
	).toBeVisible();
});
