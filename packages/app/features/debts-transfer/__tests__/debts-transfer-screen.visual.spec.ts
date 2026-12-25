import { mergeTests } from "@playwright/test";
import assert from "node:assert";

import { test as currenciesPickerFixture } from "~app/components/app/__tests__/currencies-picker.utils";
import { test as debtsGroupFixture } from "~app/components/app/__tests__/debts-group.utils";
import { test as peerFixture } from "~app/components/app/__tests__/peer.utils";
import { defaultGenerateDebts } from "~tests/frontend/generators/debts";
import { onlyOn } from "~tests/frontend/tags";

import {
	test as localTest,
	transferError,
} from "./debts-transfer-screen.utils";

const test = mergeTests(
	localTest,
	debtsGroupFixture,
	peerFixture,
	currenciesPickerFixture,
);

test(
	"Partial transfer failure",
	onlyOn.biggest,
	async ({
		openTransferForRetry,
		submitButton,
		verifyToastTexts,
		suspendedOverlay,
		retryButton,
		expectScreenshotWithSchemes,
	}) => {
		await openTransferForRetry();
		await submitButton.click();
		await verifyToastTexts([
			"Debt added",
			`Error adding debt: ${transferError}`,
		]);
		await expectScreenshotWithSchemes("partial-transfer", {
			locator: [suspendedOverlay, retryButton],
			expandPixels: 16,
			shift: -12,
		});
	},
);

test(
	"No debts",
	onlyOn.smallest,
	async ({
		openDebtsTransferScreen,
		expectScreenshotWithSchemes,
		mockDebtsTransfer,
		transferForm,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer({
			generateDebts: () => [],
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await expectScreenshotWithSchemes("no-debts", { locator: transferForm });
	},
);

test("Mixed amounts, resolved debt and added currency", async ({
	api,
	openDebtsTransferScreen,
	expectScreenshotWithSchemes,
	mockDebtsTransfer,
	debtsGroup,
	peer: peerSelector,
	showResolvedDebtsSwitch,
	allMaxButton,
	addCurrencyButton,
	currencyButton,
	amountInput,
}) => {
	const { fromPeer, toPeer } = await mockDebtsTransfer({
		generateDebts: (opts) => {
			const [first, second, third, fourth] = defaultGenerateDebts({
				...opts,
				amount: 4,
			});
			assert.ok(first);
			assert.ok(second);
			assert.ok(third);
			assert.ok(fourth);
			return [
				{ ...first, currencyCode: "USD", amount: 1000n },
				{ ...second, currencyCode: "USD", amount: -1000n },
				{ ...third, currencyCode: "EUR", amount: 2500n },
				{ ...fourth, currencyCode: "GBP", amount: -1500n },
			];
		},
	});
	await openDebtsTransferScreen({
		fromPeerId: fromPeer.id,
		toPeerId: toPeer.id,
	});
	await showResolvedDebtsSwitch.click();
	await allMaxButton.click();
	api.mockFirst("currency.top", { items: [] });
	await addCurrencyButton.click();
	await currencyButton("JPY").click();
	await amountInput("JPY").fill("12");
	await amountInput("JPY").press("Tab");
	await amountInput("JPY").focus();
	await expectScreenshotWithSchemes("mixed-amounts", {
		mask: [debtsGroup, peerSelector, showResolvedDebtsSwitch],
	});
});
