import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { test as currenciesPickerTest } from "~app/components/app/__tests__/currencies-picker.utils";
import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateDebts } from "~tests/frontend/generators/debts";
import { numberToBigInt } from "~utils/bigint";
import { CURRENCY_CODES, currencyDigits } from "~utils/currency-data";

import { test as localTest } from "./utils";

const test = mergeTests(localTest, currenciesPickerTest);

test("Draft amount rounds to the selected currency’s precision before submission", async ({
	api,
	page,
	faker,
	mockBase,
	amountInput,
	currencyInput,
	fillCurrency,
	fillValidForm,
	addButton,
	verifyToastTexts,
}) => {
	const {
		peers: [peer],
	} = await mockBase();
	assert.ok(peer);
	const pick = (digits: number) =>
		faker.helpers.arrayElement(
			CURRENCY_CODES.filter((code) => currencyDigits(code) === digits),
		);
	const initial = pick(2);
	const target = pick(0);
	api.mockFirst("currency.top", {
		items: [{ currencyCode: initial, count: 1 }],
	});
	const writes: [string, bigint][] = [];
	api.mockFirst("debts.add", ({ input }) => {
		writes.push([input.currencyCode, input.amount]);
		throw new TRPCError({ code: "FORBIDDEN", message: "Test submission" });
	});
	await page.navigate({ to: "/debts/add" });
	await fillValidForm(peer);
	await amountInput.fill("12.56");
	await amountInput.press("Tab");
	await fillCurrency(currencyInput, pick(4));
	await expect(amountInput).toHaveValue("12.56");
	await fillCurrency(currencyInput, target);
	await expect(amountInput).toHaveValue("13");
	await addButton.click();
	await verifyToastTexts("Test submission");
	expect(writes).toEqual([[target, 13n]]);
});

test("Submits decimal amounts as bigint minor units", async ({
	api,
	page,
	mockBase,
	fillValidForm,
	amountInput,
	addButton,
	verifyToastTexts,
}) => {
	const {
		peers: [peer],
		topCurrencies: [currency],
	} = await mockBase(1);
	assert.ok(peer && currency);
	const digits = currencyDigits(currency.currencyCode);
	const amount = Number((12.34).toFixed(digits));
	let submitted: bigint | undefined = undefined;
	api.mockFirst("debts.add", ({ input }) => {
		submitted = input.amount;
		throw new TRPCError({ code: "FORBIDDEN", message: "Test submission" });
	});
	await page.navigate({ to: "/debts/add" });
	await fillValidForm(peer);
	await amountInput.fill(String(amount));
	await amountInput.press("Tab");
	await addButton.click();
	await verifyToastTexts("Test submission");
	expect(submitted).toBe(numberToBigInt(amount, digits));
});

test("On load", async ({
	page,
	addButton,
	mockBase,
	snapshotQueries,
	awaitCacheKey,
}) => {
	await mockBase();
	await snapshotQueries(async () => {
		await page.navigate({ to: "/debts/add" });
		await awaitCacheKey("currency.top");
		await awaitCacheKey("peers.suggestTop");
	});
	await expect(page).toHaveTitle("RA - Add debt");
	await expect(addButton).toBeDisabled();
});

test("peerId query param pre-selects peer", async ({
	page,
	mockBase,
	awaitCacheKey,
}) => {
	const { peers } = await mockBase();
	const [peer] = peers;
	assert.ok(peer);

	await page.navigate({ to: "/debts/add", search: { peerId: peer.id } });
	await awaitCacheKey("peers.get", { input: { id: peer.id } });

	await expect(
		page.getByTestId("peer").filter({ hasText: peer.name }),
	).toBeVisible();
});

test("Back and Forward update the selected peer and keep the draft", async ({
	page,
	addButton,
	amountInput,
	noteInput,
	mockBase,
	awaitCacheKey,
	fillValidForm,
}) => {
	const { peers } = await mockBase();
	const [peer] = peers;
	assert.ok(peer);
	const selectedPeer = page.getByTestId("peer").filter({ hasText: peer.name });

	await page.navigate({ to: "/debts/add" });
	await awaitCacheKey("currency.top");
	await awaitCacheKey("peers.suggestTop");
	await fillValidForm(peer);
	await page.expectUrl({ to: "/debts/add", search: { peerId: peer.id } });
	await expect(addButton).toBeEnabled();

	await page.goBack();
	await page.expectUrl({ to: "/debts/add" });
	await expect(selectedPeer).toBeHidden();
	await expect(addButton).toBeDisabled();
	await expect(amountInput).toHaveValue("10");
	await expect(noteInput).toHaveValue("Test debt note");

	await page.goForward();
	await page.expectUrl({ to: "/debts/add", search: { peerId: peer.id } });
	await expect(selectedPeer).toBeVisible();
	await expect(addButton).toBeEnabled();
});

test.describe("Invalid form disables submit button", () => {
	test("on invalid amount", async ({
		page,
		addButton,
		amountInput,
		amountInputWrapper,
		mockBase,
		awaitCacheKey,
		fillValidForm,
	}) => {
		const { peers } = await mockBase();
		const [peer] = peers;
		assert.ok(peer);

		await page.navigate({ to: "/debts/add" });
		await awaitCacheKey("currency.top");
		await awaitCacheKey("peers.suggestTop");
		await fillValidForm(peer);
		await expect(addButton).toBeEnabled();

		await amountInput.fill("");
		await amountInput.press("Tab");
		await expect(amountInputWrapper.getByText("Enter an amount")).toBeVisible();
		await expect(addButton).toBeDisabled();
		await amountInput.fill("0");
		await amountInput.press("Tab");
		await expect(
			amountInputWrapper.getByText("Debt amount should be non-zero"),
		).toBeVisible();
		await expect(addButton).toBeDisabled();
	});

	test("on empty or whitespace-only note", async ({
		page,
		addButton,
		noteInput,
		mockBase,
		awaitCacheKey,
		fillValidForm,
	}) => {
		const { peers } = await mockBase();
		const [peer] = peers;
		assert.ok(peer);

		await page.navigate({ to: "/debts/add" });
		await awaitCacheKey("currency.top");
		await awaitCacheKey("peers.suggestTop");
		await fillValidForm(peer);

		await noteInput.fill("");
		await expect(addButton).toBeDisabled();
		await noteInput.fill(" \u00A0 ");
		await expect(addButton).toBeDisabled();
	});

	test("on missing peer", async ({
		page,
		addButton,
		amountInput,
		noteInput,
		mockBase,
		awaitCacheKey,
	}) => {
		await mockBase();

		await page.navigate({ to: "/debts/add" });
		await awaitCacheKey("currency.top");
		await awaitCacheKey("peers.suggestTop");

		// Fill amount and note but leave peer empty — form stays invalid
		await amountInput.fill("10");
		await amountInput.press("Tab");
		await noteInput.fill("Test debt note");
		await expect(addButton).toBeDisabled();
	});

	test("on deselecting the peer from a valid form", async ({
		page,
		addButton,
		mockBase,
		awaitCacheKey,
		fillValidForm,
	}) => {
		const {
			peers: [peer],
		} = await mockBase();
		assert.ok(peer);
		await page.navigate({ to: "/debts/add" });
		await awaitCacheKey("currency.top");
		await awaitCacheKey("peers.suggestTop");
		await fillValidForm(peer);
		await expect(addButton).toBeEnabled();
		await page.getByTestId("peer").filter({ hasText: peer.name }).click();
		await page.expectUrl({ to: "/debts/add" });
		await expect(addButton).toBeDisabled();
	});

	test("on missing currency", async ({
		page,
		addButton,
		api,
		mockBase,
		awaitCacheKey,
		fillValidForm,
	}) => {
		const { peers, topCurrencies } = await mockBase();
		const [peer] = peers;
		assert.ok(peer);

		const createPause = api.createPause();
		api.mockFirst("currency.top", async () => {
			await createPause.promise;
			return { items: topCurrencies.toSorted((a, b) => b.count - a.count) };
		});

		await page.navigate({ to: "/debts/add" });
		await awaitCacheKey("peers.suggestTop");

		await fillValidForm(peer);
		await expect(addButton).toBeDisabled();

		createPause.resolve();
		await awaitCacheKey("currency.top");
		await expect(addButton).toBeEnabled();
	});
});

test("'debts.add' mutation", async ({
	page,
	api,
	addButton,
	amountInput,
	currencyInput,
	dateInput,
	noteInput,
	mockBase,
	snapshotQueries,
	withLoader,
	verifyToastTexts,
	awaitCacheKey,
	fillValidForm,
	faker,
}) => {
	const { peers, topCurrencies } = await mockBase();
	const [peer] = peers;
	assert.ok(peer);
	const [topCurrency] = topCurrencies.toSorted((a, b) => b.count - a.count);
	assert.ok(topCurrency);
	const debtId = faker.string.uuid();

	api.mockFirst("debts.add", () => {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: `Mock "debts.add" error`,
		});
	});

	await page.navigate({ to: "/debts/add" });
	await awaitCacheKey("currency.top");
	await awaitCacheKey("peers.suggestTop");

	await fillValidForm(peer);

	await snapshotQueries(
		async () => {
			await addButton.click();
			await awaitCacheKey("debts.add", { error: 1 });
			await verifyToastTexts(`Mock "debts.add" error`);
		},
		{ name: "error" },
	);
	await page.expectUrl({ to: "/debts/add", search: { peerId: peer.id } });

	const createPause = api.createPause();
	api.mockFirst("debts.add", async () => {
		await createPause.promise;
		return {
			id: debtId,
			updatedAt: fixedTime,
			reverseAccepted: false,
		};
	});
	const buttonWithLoader = withLoader(addButton);
	await expect(buttonWithLoader).toBeHidden();
	await snapshotQueries(
		async () => {
			await addButton.click();
			await verifyToastTexts("Adding debt..");
		},
		{ name: "loading" },
	);
	await expect(addButton).toBeDisabled();
	await expect(buttonWithLoader).toBeVisible();
	for (const input of [amountInput, currencyInput, dateInput(), noteInput]) {
		await expect(input).toBeDisabled();
	}

	const [debt] = defaultGenerateDebts({ faker, peerId: peer.id, amount: 1 });
	assert.ok(debt);
	api.mockFirst("debts.get", ({ input: { id } }) => {
		if (id === debtId) {
			return { ...debt, id: debtId, currencyCode: topCurrency.currencyCode };
		}
		throw new TRPCError({
			code: "NOT_FOUND",
			message: `Debt "${id}" not found`,
		});
	});

	await snapshotQueries(
		async () => {
			createPause.resolve();
			await awaitCacheKey("debts.add");
			await verifyToastTexts("Debt added");
		},
		{ name: "success", blacklistKeys: "peers.get", skipQueries: true },
	);
	await page.expectUrl({ to: "/debts/$id", params: { id: debtId } });
});

test("navigating to a newly added debt doesn't refetch it", async ({
	page,
	api,
	addButton,
	mockBase,
	awaitCacheKey,
	fillValidForm,
	faker,
	snapshotQueries,
}) => {
	const { peers, topCurrencies } = await mockBase();
	const [peer] = peers;
	assert.ok(peer);
	const [topCurrency] = topCurrencies.toSorted((a, b) => b.count - a.count);
	assert.ok(topCurrency);
	const debtId = faker.string.uuid();

	api.mockFirst("debts.add", () => ({
		id: debtId,
		updatedAt: fixedTime,
		reverseAccepted: false,
	}));
	const [debt] = defaultGenerateDebts({ faker, peerId: peer.id, amount: 1 });
	assert.ok(debt);
	api.mockFirst("debts.get", ({ input: { id } }) => {
		if (id !== debtId) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: `Debt "${id}" not found`,
			});
		}
		return { ...debt, id: debtId, currencyCode: topCurrency.currencyCode };
	});

	await page.navigate({ to: "/debts/add" });
	await awaitCacheKey("currency.top");
	await awaitCacheKey("peers.suggestTop");
	await fillValidForm(peer);

	await snapshotQueries(async () => {
		await addButton.click();
		await page.expectUrl({ to: "/debts/$id", params: { id: debtId } });
	});
});
