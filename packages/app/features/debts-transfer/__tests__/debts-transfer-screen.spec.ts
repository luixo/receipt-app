import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";
import assert from "node:assert";
import { values } from "remeda";

import { test as currenciesPickerTest } from "~app/components/app/__tests__/currencies-picker.utils";
import {
	MAX_DEBT_NOTE_LENGTH,
	MAX_USERNAME_LENGTH,
} from "~app/utils/validation";
import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateDebts } from "~tests/frontend/generators/debts";
import { numberToBigInt } from "~utils/bigint";
import { currencyDigits } from "~utils/currency-data";

import {
	test as originalTest,
	transferError,
} from "./debts-transfer-screen.utils";

const test = mergeTests(originalTest, currenciesPickerTest);

test("Max and All max remain available for large balances", async ({
	mockDebtsTransfer,
	openDebtsTransferScreen,
	allMaxButton,
	amountRow,
	submitButton,
}) => {
	const { fromPeer, toPeer, debts } = await mockDebtsTransfer({
		generateDebts: (opts) =>
			defaultGenerateDebts({ ...opts, amount: 1 }).map((debt) => ({
				...debt,
				amount: 9_007_199_254_740_993n,
			})),
	});
	const [debt] = debts;
	assert.ok(debt);
	await openDebtsTransferScreen({
		fromPeerId: fromPeer.id,
		toPeerId: toPeer.id,
	});
	await expect(amountRow(debt.currencyCode).getByText("Max")).toBeVisible();
	await allMaxButton.click();
	await expect(submitButton).toBeEnabled();
});

test("Max submits the exact balance even after focusing the rounded amount", async ({
	api,
	mockDebtsTransfer,
	openDebtsTransferScreen,
	amountInput,
	amountRow,
	submitButton,
	verifyToastTexts,
}) => {
	const amount = 9_007_199_254_740_993n;
	const { fromPeer, toPeer, debts } = await mockDebtsTransfer({
		generateDebts: (opts) =>
			defaultGenerateDebts({ ...opts, amount: 1 }).map((debt) => ({
				...debt,
				amount,
			})),
	});
	const [debt] = debts;
	assert.ok(debt);
	const writes: bigint[] = [];
	api.mockFirst("debts.add", ({ input }) => {
		writes.push(input.amount);
		return {
			id: `transfer-${input.peerId}`,
			updatedAt: Temporal.Now.zonedDateTimeISO(),
			reverseAccepted: false,
		};
	});
	await openDebtsTransferScreen({
		fromPeerId: fromPeer.id,
		toPeerId: toPeer.id,
	});
	await amountRow(debt.currencyCode).getByText("Max").click();
	await amountInput(debt.currencyCode).press("Tab");
	await submitButton.click();
	await verifyToastTexts("2 debts added");
	expect(writes).toEqual([-amount, amount]);
});

test.describe("Header", () => {
	test("Title", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		page,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await expect(page).toHaveTitle("RA - Transfer debts");
	});

	test("Back button goes to debts list when no from peer", async ({
		mockBase,
		openDebtsTransferScreen,
		page,
		backLink,
	}) => {
		await mockBase();
		await openDebtsTransferScreen();
		await backLink.click();
		await page.expectUrl({ to: "/debts" });
	});

	test("Back button goes to peer debts when from peer selected", async ({
		api,
		mockDebtsTransfer,
		openDebtsTransferScreen,
		backLink,
		page,
	}) => {
		const { fromPeer, debts } = await mockDebtsTransfer();
		api.mockFirst("debts.getByPeerPaged", {
			items: debts.map((debt) => debt.id),
			count: 0,
			cursor: 0,
		});
		await openDebtsTransferScreen({ fromPeerId: fromPeer.id });
		await backLink.click();
		await page.expectUrl({
			to: "/debts/peer/$id",
			params: { id: fromPeer.id },
		});
	});
});

test.describe("Peer selection", () => {
	test("Selecting and reselecting peers updates URL and removes form without source", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		fromPeerSuggestInput,
		toPeerSuggestInput,
		suggestOption,
		peersSuggest,
		transferForm,
		page,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen();
		await fromPeerSuggestInput.click();
		await suggestOption(fromPeer.name).click();
		await page.expectUrl({
			to: "/debts/transfer",
			search: { from: fromPeer.id },
		});
		await expect(transferForm).toBeVisible();
		await toPeerSuggestInput.click();
		await suggestOption(toPeer.name).click();
		await page.expectUrl({
			to: "/debts/transfer",
			search: { from: fromPeer.id, to: toPeer.id },
		});
		await peersSuggest.filter({ hasText: toPeer.name }).click();
		await page.expectUrl({
			to: "/debts/transfer",
			search: { from: fromPeer.id },
		});
		await expect(transferForm).toBeVisible();
		await peersSuggest.filter({ hasText: fromPeer.name }).click();
		await page.expectUrl({ to: "/debts/transfer", search: {} });
		await expect(transferForm).not.toBeAttached();
	});

	test("Pre-selected peers via URL params shows form", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		awaitCacheKey,
		transferForm,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		await expect(transferForm).toBeVisible();
	});

	test("Same peer selected for from and to disables submit", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		submitButton,
		awaitCacheKey,
	}) => {
		const { fromPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: fromPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		await expect(submitButton).toBeDisabled();
	});

	test("Only from peer selected shows form", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		awaitCacheKey,
		transferForm,
		allMaxButton,
		submitButton,
		toPeerSuggestInput,
		suggestOption,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen({ fromPeerId: fromPeer.id });
		await awaitCacheKey("debts.getAllPeer");
		await expect(transferForm).toBeVisible();
		await allMaxButton.click();
		await expect(submitButton).toBeDisabled();
		await toPeerSuggestInput.click();
		await suggestOption(toPeer.name).click();
		await expect(submitButton).toBeEnabled();
	});

	test("Only to peer selected without from shows no form", async ({
		mockBase,
		openDebtsTransferScreen,
		transferForm,
	}) => {
		const { toPeer } = await mockBase();
		await openDebtsTransferScreen({ toPeerId: toPeer.id });
		await expect(transferForm).not.toBeAttached();
	});
});

test.describe("Form validation", () => {
	test("A cleared amount blocks transfer until a value or zero is entered", async ({
		api,
		mockBase,
		openDebtsTransferScreen,
		allMaxButton,
		amountInput,
		amountRow,
		submitButton,
	}) => {
		const { fromPeer, toPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [
				{ currencyCode: "USD", sum: 1250n },
				{ currencyCode: "EUR", sum: 500n },
			],
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await allMaxButton.click();
		await expect(submitButton).toBeEnabled();

		const dollar = amountInput("USD");
		const error = amountRow("USD").getByText("Enter an amount");
		await dollar.fill("");
		await dollar.press("Tab");
		await expect(error).toBeVisible();
		await expect(submitButton).toBeDisabled();
		await dollar.fill("0");
		await dollar.press("Tab");
		await expect(error).toBeHidden();
		await expect(submitButton).toBeEnabled();
	});

	test("Submit button disabled when no amounts entered", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		submitButton,
		awaitCacheKey,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		await expect(submitButton).toBeDisabled();
	});

	test("Submit button enabled when valid amounts entered", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		submitButton,
		awaitCacheKey,
		amountInput,
		transferForm,
	}) => {
		const { fromPeer, toPeer, debts } = await mockDebtsTransfer();
		assert.ok(debts[0]);
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		await expect(transferForm).toBeVisible();
		const firstDebtAmountInput = amountInput(debts[0].currencyCode);
		await firstDebtAmountInput.fill("10");
		await firstDebtAmountInput.press("Tab");
		await expect(submitButton).toBeEnabled();
	});
});

test.describe("Currency management", () => {
	test("An extra currency transfers once when its balance becomes visible", async ({
		api,
		mockBase,
		openDebtsTransferScreen,
		showResolvedDebtsSwitch,
		addCurrencyButton,
		currencyButton,
		amountInput,
		amountRow,
		submitButton,
		verifyToastTexts,
	}) => {
		const { fromPeer, toPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [{ currencyCode: "EUR", sum: 0n }],
		});
		api.mockFirst("currency.top", { items: [] });
		const amounts: bigint[] = [];
		api.mockFirst("debts.add", ({ input }) => {
			amounts.push(input.amount);
			return {
				id: `transfer-${amounts.length}`,
				updatedAt: fixedTime,
				reverseAccepted: false,
			};
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await addCurrencyButton.click();
		await currencyButton("EUR").click();
		await showResolvedDebtsSwitch.click();
		await expect(amountRow("EUR")).toHaveCount(1);
		await expect(amountRow("EUR").getByText("Max")).toBeVisible();
		await showResolvedDebtsSwitch.click();
		const euro = amountInput("EUR");
		for (const amount of ["12", "7"]) {
			await euro.fill(amount);
			await euro.press("Tab");
			await submitButton.click();
			await verifyToastTexts("2 debts added");
			await expect(amountRow("EUR")).toHaveCount(1);
			await expect(euro).toHaveValue("0");
			await expect(submitButton).toBeDisabled();
		}
		expect(amounts).toEqual([-1200n, 1200n, -700n, 700n]);
	});

	test("Removing the only nonzero currency revalidates a dirty remaining field", async ({
		api,
		icon,
		mockDebtsTransfer,
		openDebtsTransferScreen,
		addCurrencyButton,
		currencyButton,
		amountInput,
		amountRow,
		submitButton,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer({
			generateDebts: () => [],
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		api.mockFirst("currency.top", { items: [] });
		await addCurrencyButton.click();
		await currencyButton("EUR").click();
		await addCurrencyButton.click();
		await currencyButton("USD").click();
		const dollarInput = amountInput("USD");
		await dollarInput.fill("5");
		await dollarInput.press("Tab");
		await dollarInput.fill("0");
		await dollarInput.press("Tab");
		const euroInput = amountInput("EUR");
		await euroInput.fill("12");
		await euroInput.press("Tab");
		await expect(submitButton).toBeEnabled();
		await amountRow("EUR")
			.getByRole("button")
			.filter({ has: icon("trash") })
			.click();
		await expect(euroInput).not.toBeAttached();
		await expect(dollarInput).toHaveValue("0");
		await expect(submitButton).toBeDisabled();
	});

	test("Peer without debts can add, enter and remove a currency", async ({
		api,
		icon,
		mockDebtsTransfer,
		openDebtsTransferScreen,
		addCurrencyButton,
		currencyButton,
		currenciesPicker,
		amountInput,
		amountRow,
		submitButton,
		transferForm,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer({
			generateDebts: () => [],
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await expect(transferForm).toContainText("No debts");
		await expect(submitButton).toBeDisabled();
		api.mockFirst("currency.top", { items: [] });
		await addCurrencyButton.click();
		await expect(currenciesPicker).toBeVisible();
		await currencyButton("EUR").click();
		await expect(currenciesPicker).toBeHidden();
		const euroInput = amountInput("EUR");
		await expect(euroInput).toBeVisible();
		await expect(submitButton).toBeDisabled();
		await euroInput.fill("12");
		await euroInput.press("Tab");
		await expect(submitButton).toBeEnabled();
		await euroInput.fill("0");
		await euroInput.press("Tab");
		await expect(submitButton).toBeDisabled();
		await euroInput.fill("12");
		await euroInput.press("Tab");
		await expect(submitButton).toBeEnabled();
		await amountRow("EUR")
			.getByRole("button")
			.filter({ has: icon("trash") })
			.click();
		await expect(euroInput).not.toBeAttached();
		await expect(transferForm).toContainText("No debts");
		await expect(submitButton).toBeDisabled();
	});

	test("Add currency button opens modal", async ({
		api,
		mockDebtsTransfer,
		openDebtsTransferScreen,
		addCurrencyButton,
		awaitCacheKey,
		currenciesPicker,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		api.mockFirst("currency.top", { items: [] });
		await addCurrencyButton.click();
		await expect(currenciesPicker).toBeVisible();
	});

	test("All max button fills all fields with max values", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		allMaxButton,
		awaitCacheKey,
		page,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		await allMaxButton.click();
		const inputs = await page.getByRole("textbox").all();
		await Promise.all(
			inputs.map((input) => expect(input).not.toHaveValue("0")),
		);
	});
});

test.describe("Show resolved debts option", () => {
	for (const draft of ["", "1000000000000000"]) {
		test(`EUR transfer ignores a hidden USD draft: ${draft || "blank"}`, async ({
			api,
			mockBase,
			openDebtsTransferScreen,
			showResolvedDebtsSwitch,
			amountInput,
			submitButton,
			verifyToastTexts,
		}) => {
			const { fromPeer, toPeer } = await mockBase();
			api.mockFirst("debts.getAllPeer", {
				items: [
					{ currencyCode: "EUR", sum: 2500n },
					{ currencyCode: "USD", sum: 0n },
				],
			});
			const writes: [string, bigint][] = [];
			api.mockFirst("debts.add", ({ input }) => {
				writes.push([input.currencyCode, input.amount]);
				return {
					id: `transfer-${input.peerId}`,
					updatedAt: Temporal.Now.zonedDateTimeISO(),
					reverseAccepted: false,
				};
			});
			await openDebtsTransferScreen({
				fromPeerId: fromPeer.id,
				toPeerId: toPeer.id,
			});
			const euro = amountInput("EUR");
			const dollar = amountInput("USD");
			await euro.fill("5");
			await euro.press("Tab");
			await showResolvedDebtsSwitch.click();
			await dollar.fill("4");
			await dollar.press("Tab");
			await expect(submitButton).toBeEnabled();
			await dollar.fill(draft);
			await dollar.press("Tab");
			await expect(submitButton).toBeEnabled({ enabled: draft !== "" });
			await showResolvedDebtsSwitch.click();
			await expect(dollar).not.toBeAttached();
			await expect(submitButton).toBeEnabled();
			await euro.fill("8");
			await euro.press("Tab");
			await submitButton.click();
			await verifyToastTexts("2 debts added");
			expect(writes).toEqual([
				["EUR", -800n],
				["EUR", 800n],
			]);
			await expect(euro).toHaveValue("0");
			await expect(submitButton).toBeDisabled();
		});
	}

	test("A hidden draft cannot enable a transfer by itself", async ({
		api,
		mockBase,
		openDebtsTransferScreen,
		showResolvedDebtsSwitch,
		amountInput,
		submitButton,
	}) => {
		const { fromPeer, toPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [
				{ currencyCode: "USD", sum: 0n },
				{ currencyCode: "EUR", sum: 2500n },
			],
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await showResolvedDebtsSwitch.click();
		const dollar = amountInput("USD");
		await dollar.fill("12");
		await dollar.press("Tab");
		await expect(submitButton).toBeEnabled();
		await showResolvedDebtsSwitch.click();
		await expect(dollar).not.toBeAttached();
		await expect(submitButton).toBeDisabled();
		await showResolvedDebtsSwitch.click();
		await expect(dollar).toHaveValue("+12");
		await expect(submitButton).toBeEnabled();
	});

	test("Resolved USD is toggled alongside EUR; single Max and sign control update amount", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		showResolvedDebtsSwitch,
		amountInput,
		amountRow,
		submitButton,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer({
			generateDebts: (opts) => {
				const [first, second, third] = defaultGenerateDebts({
					...opts,
					amount: 3,
				});
				assert.ok(first);
				assert.ok(second);
				assert.ok(third);
				return [
					{ ...first, currencyCode: "USD", amount: 1000n },
					{ ...second, currencyCode: "USD", amount: -1000n },
					{ ...third, currencyCode: "EUR", amount: 2500n },
				];
			},
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await expect(amountInput("USD")).not.toBeAttached();
		await expect(amountInput("EUR")).toBeVisible();
		await showResolvedDebtsSwitch.click();
		await expect(amountInput("USD")).toBeVisible();
		await expect(submitButton).toBeDisabled();
		await amountRow("EUR").getByText("Max", { exact: true }).click();
		await expect(amountInput("EUR")).toHaveValue("+25");
		await expect(amountInput("USD")).toHaveValue("0");
		await expect(submitButton).toBeEnabled();
		await amountInput("EUR").fill("-12");
		await amountInput("EUR").press("Tab");
		await expect(amountInput("EUR")).toHaveValue("-12");
		await amountRow("EUR").getByTestId("debts-transfer-sign").click();
		await expect(amountInput("EUR")).toHaveValue("+12");
		await showResolvedDebtsSwitch.click();
		await expect(amountInput("USD")).not.toBeAttached();
		await expect(submitButton).toBeEnabled();
	});

	test("A fully settled peer can still show and hide their currencies", async ({
		api,
		mockBase,
		openDebtsTransferScreen,
		showResolvedDebtsSwitch,
		amountInput,
		allMaxButton,
		transferForm,
	}) => {
		const { fromPeer, toPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [{ currencyCode: "USD", sum: 0n }],
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await expect(transferForm).toContainText("All debts are settled");
		await expect(allMaxButton).toBeHidden();
		await showResolvedDebtsSwitch.click();
		await expect(amountInput("USD")).toBeEditable();
		await showResolvedDebtsSwitch.click();
		await expect(amountInput("USD")).toBeHidden();
		await expect(showResolvedDebtsSwitch).toBeVisible();
	});

	test("Shows option when there are resolved debts", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		awaitCacheKey,
		page,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer({
			generateDebts: (opts) => {
				const [firstDebt, secondDebt, thirdDebt] = defaultGenerateDebts({
					...opts,
					amount: 3,
				});
				assert.ok(firstDebt);
				assert.ok(secondDebt);
				assert.ok(thirdDebt);
				return [
					{ ...firstDebt, amount: 1000n },
					{
						...secondDebt,
						currencyCode: firstDebt.currencyCode,
						amount: -1000n,
					},
					{
						...thirdDebt,
						currencyCode: firstDebt.currencyCode === "USD" ? "EUR" : "USD",
						amount: 1000n,
					},
				];
			},
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		await expect(page.getByTestId("show-resolved-debts-switch")).toBeVisible();
		await expect(page.getByRole("switch")).toHaveAccessibleName(
			"Show resolved debts",
		);
	});

	test("Hides option when no resolved debts", async ({
		mockDebtsTransfer,
		openDebtsTransferScreen,
		awaitCacheKey,
		page,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		await expect(page.getByTestId("show-resolved-debts-switch")).toBeHidden();
	});
});

test.describe("'debts.add' mutation", () => {
	test("Limits both transfer notes for maximum-length peer names", async ({
		api,
		mockBase,
		openDebtsTransferScreen,
		allMaxButton,
		submitButton,
		awaitCacheKey,
	}) => {
		const { fromPeer, toPeer } = await mockBase();
		api.mockUtils.mockPeers(
			{ ...fromPeer, name: "🍏".repeat(MAX_USERNAME_LENGTH) },
			{ ...toPeer, publicName: "🍐".repeat(MAX_USERNAME_LENGTH) },
		);
		api.mockFirst("debts.getAllPeer", {
			items: [{ currencyCode: "EUR", sum: 2500n }],
		});
		const notes: Record<string, string> = {};
		api.mockFirst("debts.add", ({ input }) => {
			notes[input.peerId] = input.note;
			return {
				id: `transfer-${input.peerId}`,
				updatedAt: fixedTime,
				reverseAccepted: false,
			};
		});
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await allMaxButton.click();
		await submitButton.click();
		await awaitCacheKey("debts.add", 2);
		expect(notes[fromPeer.id]).toMatch(/^Transferred to 🍐+…$/u);
		expect(notes[toPeer.id]).toMatch(/^Transferred from 🍏+…$/u);
		for (const note of values(notes)) {
			expect(Array.from(note)).toHaveLength(MAX_DEBT_NOTE_LENGTH);
		}
	});

	test("Partial transfer retries only the failed source debt", async ({
		api,
		page,
		openTransferForRetry,
		submitButton,
		retryButton,
		transferForm,
		errorMessage,
		amountInput,
		allMaxButton,
		addCurrencyButton,
		peersSuggest,
		suspendedOverlay,
		withLoader,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
	}) => {
		const search = await openTransferForRetry();
		await snapshotQueries(
			async () => {
				await submitButton.click();
				await awaitCacheKey("debts.add", { success: 1, error: 1 });
				await verifyToastTexts([
					"Debt added",
					`Error adding debt: ${transferError}`,
				]);
				await expect(errorMessage()).not.toBeAttached();
				await expect(transferForm).toBeVisible();
				await expect(amountInput("EUR")).toBeDisabled();
				await expect(peersSuggest.getByRole("button")).toHaveCount(0);
				await expect(submitButton).not.toBeAttached();
				await expect(suspendedOverlay).toBeVisible();
				await expect(retryButton).toBeEnabled();
				await page.expectUrl({ to: "/debts/transfer", search });
			},
			{ name: "partial", blacklistKeys: ["peers.suggest"] },
		);

		api.clearActions();
		const retryPause = api.createPause();
		api.mockFirst("debts.add", async ({ next }) => {
			await retryPause.promise;
			return next();
		});
		await retryButton.click();
		await verifyToastTexts("Adding debt..");
		await expect(withLoader(suspendedOverlay)).toBeVisible();
		await expect(retryButton).not.toBeAttached();
		await expect(transferForm).toBeVisible();
		await expect(amountInput("EUR")).toBeDisabled();
		await expect(allMaxButton).toBeDisabled();
		await expect(addCurrencyButton).toBeDisabled();
		await expect(submitButton).toBeDisabled();
		await expect(peersSuggest.getByRole("button")).toHaveCount(0);
		retryPause.resolve();
		await expect(withLoader(suspendedOverlay)).toBeHidden();
		await expect(amountInput("EUR")).toBeEditable();
		await expect(peersSuggest.getByRole("button")).toHaveCount(2);
		await verifyToastTexts("Debt added");
		await expect(amountInput("EUR")).toHaveValue("0");
		await expect(submitButton).toBeDisabled();
		const actions = await api.getActions();
		const writes = actions
			.filter(([, key]) => key === "debts.add")
			.map((action) => action[2]);
		await page.expectUrl({ to: "/debts/transfer", search });
		expect(writes).toEqual([
			expect.objectContaining({
				peerId: search.from,
				currencyCode: "EUR",
				amount: -1000n,
			}),
		]);
	});

	test("A transfer still retries only the debit after mutation cache expiry", async ({
		api,
		page,
		openTransferForRetry,
		submitButton,
		retryButton,
		amountInput,
		awaitCacheKey,
	}) => {
		await page.clock.install();
		await openTransferForRetry();
		const amounts: bigint[] = [];
		api.mockFirst("debts.add", ({ input, next }) => {
			amounts.push(input.amount);
			return next();
		});
		await submitButton.click();
		await awaitCacheKey("debts.add", { success: 1, error: 1 });
		await expect(retryButton).toBeEnabled();
		await page.clock.fastForward("05:01");
		await expect(submitButton).not.toBeAttached();
		await expect(amountInput("EUR")).toBeDisabled();
		await retryButton.click();
		await expect(amountInput("EUR")).toHaveValue("0");
		await expect(submitButton).toBeDisabled();
		expect(amounts).toEqual([-1000n, 1000n, -1000n]);
	});

	test("error", async ({
		api,
		mockDebtsTransfer,
		openDebtsTransferScreen,
		submitButton,
		retryButton,
		errorMessage,
		awaitCacheKey,
		verifyToastTexts,
		amountInput,
		snapshotQueries,
	}) => {
		const { fromPeer, toPeer, debts } = await mockDebtsTransfer();
		assert.ok(debts[0]);
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		const firstDebtAmountInput = amountInput(debts[0].currencyCode);
		await firstDebtAmountInput.fill("10");
		await firstDebtAmountInput.press("Tab");

		const mockErrorMessage = `Mock "debts.add" error`;
		api.mockFirst("debts.add", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});

		await snapshotQueries(
			async () => {
				await submitButton.click();
				await awaitCacheKey("debts.add", { error: 2 });
				await verifyToastTexts(mockErrorMessage);
				await expect(errorMessage()).not.toBeAttached();
				await expect(firstDebtAmountInput).toHaveValue("+10");
				await expect(firstDebtAmountInput).toBeEditable();
				await expect(submitButton).toBeEnabled();
				await expect(retryButton).not.toBeAttached();
			},
			{
				name: "error",
				blacklistKeys: ["peers.suggest"],
			},
		);

		const amounts: bigint[] = [];
		api.mockFirst("debts.add", ({ input }) => {
			amounts.push(input.amount);
			return {
				id: `corrected-${input.peerId}`,
				updatedAt: fixedTime,
				reverseAccepted: false,
			};
		});
		await firstDebtAmountInput.fill("15");
		await firstDebtAmountInput.press("Tab");
		await submitButton.click();
		await verifyToastTexts("2 debts added");
		await expect(errorMessage()).not.toBeAttached();
		await expect(firstDebtAmountInput).toHaveValue("0");
		await expect(submitButton).toBeDisabled();
		const transferred = numberToBigInt(
			15,
			currencyDigits(debts[0].currencyCode),
		);
		expect(amounts).toEqual([-transferred, transferred]);
	});

	test("pending", async ({
		api,
		mockDebtsTransfer,
		openDebtsTransferScreen,
		submitButton,
		awaitCacheKey,
		withLoader,
		suspendedOverlay,
		verifyToastTexts,
		amountInput,
		snapshotQueries,
	}) => {
		const { fromPeer, toPeer, debts } = await mockDebtsTransfer();
		assert.ok(debts[0]);
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
		});
		await awaitCacheKey("debts.getAllPeer");
		const firstDebtAmountInput = amountInput(debts[0].currencyCode);
		await firstDebtAmountInput.fill("10");
		await firstDebtAmountInput.press("Tab");

		const createPause = api.createPause();
		api.mockFirst("debts.add", async ({ input }) => {
			await createPause.promise;
			return {
				id: `transfer-${input.peerId}`,
				updatedAt: fixedTime,
				reverseAccepted: false,
			};
		});
		await expect(withLoader(suspendedOverlay)).toBeHidden();

		await snapshotQueries(
			async () => {
				await submitButton.click();
				await verifyToastTexts("Adding 2 debts..");
				await expect(firstDebtAmountInput).toBeDisabled();
				await expect(submitButton).toBeDisabled();
				await expect(withLoader(suspendedOverlay)).toBeVisible();
			},
			{
				name: "pending",
				blacklistKeys: ["debts.getAllPeer", "peers.suggest"],
			},
		);
		await snapshotQueries(
			async () => {
				createPause.resolve();
				await awaitCacheKey("debts.add", { success: 2 });
				await verifyToastTexts("2 debts added");
			},
			{
				name: "success",
				blacklistKeys: ["peers.suggest"],
			},
		);
	});
});

test.describe("Error handling", () => {
	test("Handles debts.getAllPeer error gracefully", async ({
		api,
		mockDebtsTransfer,
		openDebtsTransferScreen,
		awaitCacheKey,
		consoleManager,
		errorMessage,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		const mockErrorMessage = `Mock "debts.getAllPeer" error`;
		api.mockFirst("debts.getAllPeer", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});
		consoleManager.ignore(mockErrorMessage);
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
			awaitCache: false,
		});
		await awaitCacheKey("debts.getAllPeer", { error: 1 });
		await expect(errorMessage(mockErrorMessage)).toBeVisible();
	});

	test("Handles peers.get error gracefully", async ({
		api,
		mockDebtsTransfer,
		openDebtsTransferScreen,
		consoleManager,
		errorMessage,
	}) => {
		const { fromPeer, toPeer } = await mockDebtsTransfer();
		const mockErrorMessage = `Mock "peers.get" error`;
		api.mockFirst("peers.get", () => {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: mockErrorMessage,
			});
		});
		consoleManager.ignore(mockErrorMessage);
		consoleManager.ignore(
			/Failed to load resource: the server responded with a status of 500/,
		);
		await openDebtsTransferScreen({
			fromPeerId: fromPeer.id,
			toPeerId: toPeer.id,
			awaitCache: false,
		});
		await expect(errorMessage(mockErrorMessage)).toBeVisible();
	});
});
