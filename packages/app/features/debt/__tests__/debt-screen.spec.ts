import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";

import { test as currenciesPickerTest } from "~app/components/app/__tests__/currencies-picker.utils";
import { test as debtSyncStatusTest } from "~app/components/app/__tests__/debt-sync-status.utils";
import { test as signButtonGroupTest } from "~app/components/app/__tests__/sign-button-group.utils";
import { formatCurrency, getCurrencySymbol } from "~app/utils/currency";
import { fixedTime, localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateDebts } from "~tests/frontend/generators/debts";
import { absBigInt, bigIntToNumber } from "~utils/bigint";
import { currencyDigits } from "~utils/currency-data";

import {
	test as debtControlButtonsTest,
	generateDebtWithUpdated,
} from "./debt-control-buttons.utils";
import { test as localTest } from "./debt-screen.utils";

const test = mergeTests(
	localTest,
	currenciesPickerTest,
	debtControlButtonsTest,
	debtSyncStatusTest,
	signButtonGroupTest,
);

test("On load", async ({
	page,
	mockDebt,
	openDebtScreen,
	amountInput,
	saveAmountButton,
	dateInput,
	expectDate,
	noteInput,
	saveNoteButton,
	peerPreview,
	removeDebtButton,
	debtSyncStatus,
}) => {
	const { debt, debtPeer } = await mockDebt();
	await openDebtScreen(debt.id);

	await expect(page).toHaveTitle("RA - Debt");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		`${formatCurrency(localSettings.locale, debt.currencyCode, debt.amount)} debt`,
	);
	await expect(peerPreview.filter({ hasText: debtPeer.name })).toBeVisible();
	const inputValue = await amountInput.inputValue();
	expect(Number(inputValue.replaceAll(",", ""))).toBe(
		bigIntToNumber(absBigInt(debt.amount), currencyDigits(debt.currencyCode)),
	);
	await expectDate(dateInput(), debt.timestamp);
	await expect(noteInput).toHaveValue(debt.note);
	await expect(saveAmountButton).not.toBeAttached();
	await expect(saveNoteButton).not.toBeAttached();
	await expect(removeDebtButton).toBeVisible();
	await expect(debtSyncStatus).not.toBeAttached();
});

test("Header shows sync status and receipt link when applicable", async ({
	api,
	faker,
	mockDebt,
	openDebtScreen,
	debtSyncStatus,
	receiptLinkButton,
}) => {
	const receiptId = faker.string.uuid();
	const { debt, debtPeer } = await mockDebt({
		generateDebts: (opts) =>
			defaultGenerateDebts(opts).map((generated) => ({
				...generated,
				receiptId,
			})),
	});
	api.mockFirst("peers.get", ({ input, next }) => {
		if (input.id !== debtPeer.id) {
			return next();
		}
		return {
			...debtPeer,
			connectedUser: {
				id: faker.string.uuid(),
				email: faker.internet.email(),
				avatarUrl: undefined,
			},
		};
	});

	await openDebtScreen(debt.id);

	await expect(debtSyncStatus).toBeVisible();
	await expect(receiptLinkButton(receiptId)).toBeVisible();
});

test.describe("Amount", () => {
	test("large amounts remain editable", async ({
		mockDebt,
		openDebtScreen,
		amountInput,
		saveAmountButton,
	}) => {
		const { debt } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((generated) => ({
					...generated,
					amount: -9_007_199_254_740_993n,
				})),
		});
		await openDebtScreen(debt.id);
		await expect(saveAmountButton).not.toBeAttached();
		await amountInput.fill((12.34).toFixed(currencyDigits(debt.currencyCode)));
		await amountInput.press("Tab");
		await expect(saveAmountButton).toBeEnabled();
	});

	test("invalid amount disables the save button", async ({
		mockDebt,
		openDebtScreen,
		amountInput,
		saveAmountButton,
	}) => {
		const { debt } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((generated) => ({
					...generated,
					amount: 1000n,
				})),
		});
		await openDebtScreen(debt.id);

		await amountInput.fill("0");
		await amountInput.press("Tab");
		await expect(saveAmountButton).toBeVisible();
		await expect(saveAmountButton).toBeDisabled();
	});

	test("'debts.update' mutation", async ({
		api,
		mockDebt,
		openDebtScreen,
		amountInput,
		saveAmountButton,
		signButtonNegative,
		signButtonPositive,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		const { debt } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((generated) => ({
					...generated,
					amount: 1000n,
				})),
		});
		await openDebtScreen(debt.id);
		await expect(saveAmountButton).not.toBeAttached();

		await amountInput.fill("25");
		await amountInput.press("Tab");
		await expect(saveAmountButton).toBeEnabled();

		api.mockFirst("debts.update", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: `Mock "debts.update" error`,
			});
		});
		await snapshotQueries(async () => {
			await saveAmountButton.click();
			await awaitCacheKey("debts.update", { error: 1 });
			await verifyToastTexts(`Mock "debts.update" error`);
		});
		await expect(saveAmountButton).toBeEnabled();

		const pause = api.createPause();
		api.mockFirst("debts.update", async () => {
			await pause.promise;
			return {
				updatedAt: fixedTime,
				reverseUpdated: false,
			};
		});
		await snapshotQueries(
			async () => {
				await saveAmountButton.click();
				await verifyToastTexts("Updating debt..");
			},
			{ name: "loading" },
		);
		await expect(saveAmountButton).not.toBeAttached();
		await expect(amountInput).toBeDisabled();
		await expect(signButtonNegative).toBeDisabled();
		await expect(signButtonPositive).toBeDisabled();

		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("debts.update");
				await verifyToastTexts("Debt updated successfully");
			},
			{ name: "success", skipQueries: true },
		);
		await expect(amountInput).toBeEnabled();
		await expect(signButtonNegative).toBeEnabled();
		await expect(signButtonPositive).toBeEnabled();
		expect(Number(await amountInput.inputValue())).toBe(25);
	});
});

test.describe("Note", () => {
	test("empty or whitespace-only note disables the save button", async ({
		mockDebt,
		openDebtScreen,
		noteInput,
		saveNoteButton,
	}) => {
		const { debt } = await mockDebt();
		await openDebtScreen(debt.id);

		await noteInput.fill("");
		await expect(saveNoteButton).toBeVisible();
		await expect(saveNoteButton).toBeDisabled();
		await noteInput.fill("   ");
		await expect(saveNoteButton).toBeDisabled();
	});

	test("'debts.update' mutation", async ({
		api,
		mockDebt,
		openDebtScreen,
		noteInput,
		saveNoteButton,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		const { debt } = await mockDebt();
		await openDebtScreen(debt.id);
		await expect(saveNoteButton).not.toBeAttached();

		await noteInput.fill("Updated note");
		await expect(saveNoteButton).toBeEnabled();

		api.mockFirst("debts.update", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: `Mock "debts.update" error`,
			});
		});
		await snapshotQueries(async () => {
			await saveNoteButton.click();
			await awaitCacheKey("debts.update", { error: 1 });
			await verifyToastTexts(`Mock "debts.update" error`);
		});
		await expect(saveNoteButton).toBeEnabled();

		api.mockFirst("debts.update", {
			updatedAt: fixedTime,
			reverseUpdated: false,
		});
		await snapshotQueries(
			async () => {
				await saveNoteButton.click();
				await awaitCacheKey("debts.update");
				await verifyToastTexts("Debt updated successfully");
			},
			{ name: "success" },
		);
		await expect(saveNoteButton).not.toBeAttached();
		await expect(noteInput).toHaveValue("Updated note");
	});
});

test.describe("Date", () => {
	test("mirroring the date leaves a different counterparty amount out of sync", async ({
		api,
		mockDebt,
		mockConnectedAccount,
		openDebtScreen,
		dateInput,
		fillDate,
		awaitCacheKey,
		debtSyncStatus,
		icon,
	}) => {
		const { debt, debtPeer } = await mockDebt({
			generateDebts: generateDebtWithUpdated((updatedAt) =>
				updatedAt.add({ seconds: 1 }),
			),
		});
		mockConnectedAccount(debtPeer.id);
		api.mockFirst("debts.update", {
			updatedAt: debt.updatedAt.add({ seconds: 2 }),
			reverseUpdated: true,
		});
		await openDebtScreen(debt.id);
		await fillDate(dateInput(), debt.timestamp.subtract({ days: 3 }));
		await awaitCacheKey("debts.update");
		await expect(debtSyncStatus.locator(icon("unsync"))).toBeVisible();
	});

	test("'debts.update' mutation", async ({
		api,
		mockDebt,
		openDebtScreen,
		dateInput,
		fillDate,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		const { debt } = await mockDebt();
		await openDebtScreen(debt.id);
		const nextDate = debt.timestamp.subtract({ days: 3 });

		api.mockFirst("debts.update", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: `Mock "debts.update" error`,
			});
		});
		await snapshotQueries(async () => {
			await fillDate(dateInput(), nextDate);
			await awaitCacheKey("debts.update", { error: 1 });
			await verifyToastTexts(`Mock "debts.update" error`);
		});

		api.mockFirst("debts.update", {
			updatedAt: fixedTime,
			reverseUpdated: false,
		});
		await snapshotQueries(
			async () => {
				await fillDate(dateInput(), nextDate);
				await awaitCacheKey("debts.update");
				await verifyToastTexts("Debt updated successfully");
			},
			{ name: "success" },
		);
	});
});

test.describe("Currency", () => {
	test("Focusing the amount before changing currency does not reinterpret cents as yen", async ({
		api,
		mockDebt,
		openDebtScreen,
		amountInput,
		currencyTriggerButton,
		currencyButton,
		saveAmountButton,
		verifyToastTexts,
	}) => {
		const { debt } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((item) => ({
					...item,
					currencyCode: "USD",
					amount: 1250n,
				})),
		});
		api.mockFirst("currency.top", { items: [] });
		await openDebtScreen(debt.id);
		await amountInput.press("Tab");
		await currencyTriggerButton.click();
		await currencyButton("JPY").click();
		await verifyToastTexts("Debt updated successfully");
		await expect(amountInput).toHaveValue("13");
		await expect(saveAmountButton).not.toBeAttached();
	});

	test("Accepting the counterparty's amount replaces the local draft only on success", async ({
		api,
		mockDebt,
		openDebtScreen,
		amountInput,
		saveAmountButton,
		acceptIntentionButton,
		acceptIntentionDialogYesButton,
		awaitCacheKey,
	}) => {
		const { debt } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((item) => ({
					...item,
					currencyCode: "USD",
					amount: 1250n,
					their: {
						currencyCode: "JPY",
						amount: 18n,
						timestamp: item.timestamp,
						updatedAt: item.updatedAt.add({ seconds: 1 }),
					},
				})),
		});
		await openDebtScreen(debt.id);
		await amountInput.fill("15.75");
		await amountInput.press("Tab");
		api.mockFirst("debtIntentions.accept", () => {
			throw new TRPCError({ code: "FORBIDDEN", message: "Accept failed" });
		});
		await acceptIntentionButton.click();
		await acceptIntentionDialogYesButton.click();
		await awaitCacheKey("debtIntentions.accept", { error: 1 });
		await expect(amountInput).toHaveValue("15.75");
		api.mockFirst("debtIntentions.accept", {
			updatedAt: fixedTime.add({ seconds: 2 }),
		});
		await acceptIntentionButton.click();
		await acceptIntentionDialogYesButton.click();
		await awaitCacheKey("debtIntentions.accept");
		await expect(amountInput).toHaveValue("18");
		await expect(saveAmountButton).not.toBeAttached();
	});

	test("A currency edit rounds both synced amounts and the unsaved draft", async ({
		api,
		mockDebt,
		mockConnectedAccount,
		openDebtScreen,
		amountInput,
		currencyTriggerButton,
		currencyButton,
		debtSyncStatus,
		icon,
		page,
		verifyToastTexts,
	}) => {
		const { debt } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((generated) => ({
					...generated,
					amount: -1250n,
					currencyCode: "USD",
					their: {
						amount: -1250n,
						currencyCode: "USD",
						timestamp: generated.timestamp,
						updatedAt: fixedTime,
					},
				})),
		});
		mockConnectedAccount(debt.peerId);
		api.mockFirst("currency.top", { items: [] });
		api.mockFirst("debts.update", () => {
			throw new TRPCError({ code: "FORBIDDEN", message: "Edit rejected" });
		});
		await openDebtScreen(debt.id);
		await amountInput.fill("15.75");
		await amountInput.press("Tab");
		await currencyTriggerButton.click();
		await currencyButton("JPY").click();
		await verifyToastTexts("Error updating debt: Edit rejected");
		await expect(amountInput).toHaveValue("15.75");

		api.mockFirst("debts.update", {
			updatedAt: fixedTime,
			reverseUpdated: true,
		});
		await currencyTriggerButton.click();
		await currencyButton("JPY").click();
		await verifyToastTexts("Debt updated successfully");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			`${formatCurrency(localSettings.locale, "JPY", -13n)} debt`,
		);
		await expect(amountInput).toHaveValue("16");
		await expect(debtSyncStatus.locator(icon("sync"))).toBeVisible();
	});

	test("Picking the current currency closes the picker without saving", async ({
		api,
		mockDebt,
		openDebtScreen,
		currencyTriggerButton,
		currencyButton,
		currenciesPicker,
	}) => {
		const { debt } = await mockDebt();
		api.mockFirst("currency.top", { items: [] });
		await openDebtScreen(debt.id);
		await currencyTriggerButton.click();
		await currencyButton(debt.currencyCode).click();
		await expect(currenciesPicker).toBeHidden();
		const actions = await api.getActions();
		expect(actions.some(([, key]) => key === "debts.update")).toBe(false);
	});

	test("'debts.update' mutation", async ({
		api,
		mockDebt,
		openDebtScreen,
		currencyTriggerButton,
		currencyButton,
		currenciesPicker,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		const { debt } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((generated) => ({
					...generated,
					currencyCode: "USD",
				})),
		});
		api.mockFirst("currency.top", { items: [] });
		await openDebtScreen(debt.id);

		await currencyTriggerButton.click();
		await expect(currenciesPicker).toBeVisible();
		await awaitCacheKey("currency.top");

		await snapshotQueries(async () => {
			await currencyButton("EUR").click();
			await awaitCacheKey("debts.update");
			await verifyToastTexts("Debt updated successfully");
		});
		await expect(currenciesPicker).toBeHidden();
		await expect(currencyTriggerButton).toHaveText(
			getCurrencySymbol(localSettings.locale, "EUR"),
		);
	});

	test("Changing a debt currency moves its sum between aggregated groups", async ({
		api,
		page,
		mockDebt,
		awaitCacheKey,
		currencyButton,
		currenciesPicker,
		snapshotQueries,
	}) => {
		const { debt } = await mockDebt();
		api.mockFirst("currency.top", { items: [] });
		api.mockFirst("debts.update", () => ({
			updatedAt: fixedTime,
			reverseUpdated: false,
		}));

		const debtsPreview = page.getByTestId("peer-debts-preview");
		const debtPreview = page.getByTestId("peer-debt-preview");

		await page.navigate({ to: "/debts" });
		await awaitCacheKey("debts.getAll");
		await debtsPreview.click();
		await awaitCacheKey("debts.getByPeerPaged");
		await expect(debtPreview).toHaveCount(1);
		await debtPreview.click();
		await page.expectUrl({ to: "/debts/$id", params: { id: debt.id } });

		await page.getByTestId("currency-trigger-button").click();
		await expect(currenciesPicker).toBeVisible();
		await awaitCacheKey("currency.top");
		await snapshotQueries(async () => {
			await currencyButton(debt.currencyCode === "EUR" ? "USD" : "EUR").click();
			await awaitCacheKey("debts.update");
		});
	});
});

test.describe("Remove", () => {
	test("removes without confirmation when the debt amount is zero", async ({
		api,
		page,
		mockDebt,
		openDebtScreen,
		removeDebtButton,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		const { debt, debtPeer } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((generated) => ({
					...generated,
					amount: 0n,
				})),
		});
		await openDebtScreen(debt.id);
		api.mockFirst("debts.remove", { reverseRemoved: false });
		// Removal navigates to the peer's debts page, which fetches these
		api.mockFirst("debts.getAllPeer", { items: [] });
		api.mockFirst("debts.getByPeerPaged", { items: [], count: 0, cursor: 0 });

		await snapshotQueries(
			async () => {
				await removeDebtButton.click();
				await awaitCacheKey("debts.remove");
				await verifyToastTexts("Debt removed");
			},
			{ blacklistKeys: ["debts.getAllPeer", "debts.getByPeerPaged"] },
		);
		await page.expectUrl({
			to: "/debts/peer/$id",
			params: { id: debtPeer.id },
		});
	});

	test("asks for confirmation, then handles error and success", async ({
		api,
		page,
		mockDebt,
		openDebtScreen,
		removeDebtButton,
		snapshotQueries,
		awaitCacheKey,
		verifyToastTexts,
		withLoader,
		removeDebtDialog,
	}) => {
		const { debt, debtPeer } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map((generated) => ({
					...generated,
					amount: 1000n,
				})),
		});
		await openDebtScreen(debt.id);

		await removeDebtButton.click();
		await expect(removeDebtDialog).toBeVisible();

		const removeDebtDialogYesButton = removeDebtDialog.getByRole("button", {
			name: "Yes",
		});
		const removeDebtDialogNoButton = removeDebtDialog.getByRole("button", {
			name: "No",
		});

		await removeDebtDialogNoButton.click();
		await expect(removeDebtDialog).toBeHidden();

		await removeDebtButton.click();
		api.mockFirst("debts.remove", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: `Mock "debts.remove" error`,
			});
		});
		await snapshotQueries(async () => {
			await removeDebtDialogYesButton.click();
			await awaitCacheKey("debts.remove", { error: 1 });
			await verifyToastTexts(`Mock "debts.remove" error`);
		});
		await page.expectUrl({ to: "/debts/$id", params: { id: debt.id } });

		const pause = api.createPause();
		api.mockFirst("debts.remove", async () => {
			await pause.promise;
			return { reverseRemoved: false };
		});
		// Removal navigates to the peer's debts page, which fetches these
		api.mockFirst("debts.getAllPeer", { items: [] });
		api.mockFirst("debts.getByPeerPaged", { items: [], count: 0, cursor: 0 });
		await removeDebtButton.click();
		await removeDebtDialogYesButton.click();
		await expect(removeDebtButton).toBeDisabled();
		await expect(withLoader(removeDebtButton)).toBeVisible();

		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("debts.remove");
				await verifyToastTexts("Debt removed");
			},
			{
				name: "success",
				skipQueries: true,
				blacklistKeys: ["debts.getAllPeer", "debts.getByPeerPaged"],
			},
		);
		await page.expectUrl({
			to: "/debts/peer/$id",
			params: { id: debtPeer.id },
		});
	});
});
