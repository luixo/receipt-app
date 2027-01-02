import { mergeTests } from "@playwright/test";
import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import { test as currenciesPickerTest } from "~app/components/app/__tests__/currencies-picker.utils";
import { test as currencyInputTest } from "~app/components/app/__tests__/currency-input.utils";
import {
	getItemNameInput,
	getItemPriceInput,
	getItemQuantityInput,
} from "~app/features/receipt-components/__tests__/receipt-item.utils";
import { fixedTime, localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateReceiptItems } from "~tests/frontend/generators/receipts";
import { generateCurrencyCode } from "~tests/frontend/generators/utils";
import { formatBrowserCurrency } from "~tests/frontend/utils/format-currency";
import { bigIntToNumber } from "~utils/bigint";
import { CURRENCY_CODES, currencyDigits } from "~utils/currency-data";

import { test as localTest } from "./utils";

const test = mergeTests(localTest, currencyInputTest, currenciesPickerTest);

test("On load", async ({
	page,
	addButton,
	snapshotQueries,
	awaitCacheKey,
	mockBase,
	dateInput,
	expectDate,
	currencyInput,
	expectCurrency,
}) => {
	const { topCurrencies } = await mockBase();
	const [topCurrency] = topCurrencies.toSorted((a, b) => a.count - b.count);
	assert.ok(topCurrency);

	await snapshotQueries(async () => {
		await page.navigate({ to: "/receipts/add" });
		await awaitCacheKey("currency.top");
	});
	await expect(page).toHaveTitle("RA - Add receipt");
	await expect(addButton).toBeDisabled();
	const dateField = dateInput("Issued on");
	await expectDate(
		dateField,
		fixedTime.withTimeZone(localSettings.timezone).toPlainDate(),
	);
	await expectCurrency(currencyInput, topCurrency.currencyCode);
});

test.describe("'Add' button disabled", () => {
	test("On invalid name input", async ({
		mockBase,
		addButton,
		nameInput,
		page,
		faker,
	}) => {
		await mockBase();

		await page.navigate({ to: "/receipts/add" });
		await nameInput.fill(faker.string.alpha(1));
		await expect(addButton).toBeDisabled();
		await nameInput.fill(faker.string.alpha(2));
		await expect(addButton).toBeEnabled();
	});

	test("Invalid fields in the unfinished item do not disable a valid receipt", async ({
		mockBase,
		page,
		faker,
		nameInput,
		addButton,
		addItemButton,
		itemName,
		itemPrice,
		saveItemButton,
	}) => {
		await mockBase();
		await page.navigate({ to: "/receipts/add" });
		await nameInput.fill(faker.lorem.words());
		await addItemButton.click();
		await itemName.fill(faker.commerce.productName());
		await itemPrice.fill("0");
		await itemPrice.press("Tab");
		await expect(saveItemButton).toBeDisabled();
		await expect(addButton).toBeEnabled();
	});

	test("Invalid edits block submission until all added items are corrected or removed", async ({
		api,
		mockBase,
		page,
		nameInput,
		addItemButton,
		fillForm,
		saveItemButton,
		itemCards,
		addButton,
		awaitCacheKey,
	}) => {
		await mockBase();
		api.mockFirst("currency.top", {
			items: [{ currencyCode: "USD", count: 1 }],
		});
		api.mockFirst("receipts.add", () => {
			throw new TRPCError({ code: "FORBIDDEN", message: "Test submission" });
		});
		await page.navigate({ to: "/receipts/add" });
		await nameInput.fill("Lunch");
		await addItemButton.click();
		for (const name of ["Pizza", "Soup"]) {
			await fillForm({ name, price: 8 });
			await saveItemButton.click();
		}
		await expect(itemCards).toHaveCount(2);
		await expect(addButton).toBeEnabled();
		const pizza = itemCards.first();
		const price = getItemPriceInput(pizza);
		for (const [field, invalid, valid] of [
			[price, "0", "8"],
			[price, "", "12"],
			[getItemQuantityInput(pizza), "0", "2"],
		] as const) {
			await field.fill(invalid);
			await field.press("Tab");
			await expect(addButton).toBeDisabled();
			await field.fill(valid);
			await field.press("Tab");
			await expect(addButton).toBeEnabled();
		}

		const name = getItemNameInput(pizza);
		await name.fill("");
		await name.press("Tab");
		await expect(addButton).toBeDisabled();
		await nameInput.evaluate((input) => input.closest("form")?.requestSubmit());
		const soup = itemCards.last();
		const soupPrice = getItemPriceInput(soup);
		await soupPrice.fill("0");
		await soupPrice.press("Tab");
		await name.fill("Margherita");
		await name.press("Tab");
		await expect(addButton).toBeDisabled();
		await soup.getByTestId("receipt-item-menu").click();
		await page.getByText("Remove item").click();
		await expect(itemCards).toHaveCount(1);
		await expect(addButton).toBeEnabled();
		await addButton.click();
		await awaitCacheKey("receipts.add", { error: 1 });
		const actions = await api.getActions();
		const submissions = actions
			.filter(([, key]) => key === "receipts.add")
			.map((action) => action[2]);
		expect(submissions).toMatchObject([
			{ items: [{ name: "Margherita", price: 1200n, quantity: 2 }] },
		]);
	});
});

test("'receipts.add' mutation", async ({
	page,
	api,
	mockBase,
	addButton,
	nameInput,
	dateInput,
	fillDate,
	currencyInput,
	snapshotQueries,
	withLoader,
	verifyToastTexts,
	awaitCacheKey,
	faker,
	fillCurrency,
}) => {
	const { peer: selfPeer } = await mockBase();
	api.mockFirst("receipts.add", () => {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: `Mock "receipts.add" error`,
		});
	});

	const receiptName = faker.lorem.words();
	const receiptId = faker.string.uuid();
	const receiptDate = fixedTime.toPlainDate().add({ months: 1 });
	const receiptCurrencyCode = generateCurrencyCode(faker);

	const dateField = dateInput("Issued on");
	await page.navigate({ to: "/receipts/add" });
	await nameInput.fill(receiptName);
	await fillDate(dateField, receiptDate);
	await fillCurrency(currencyInput, receiptCurrencyCode);

	await snapshotQueries(
		async () => {
			await addButton.click();
			await awaitCacheKey("receipts.add", { error: 1 });
			await verifyToastTexts(`Mock "receipts.add" error`);
		},
		{ name: "error" },
	);
	await page.expectUrl({ to: "/receipts/add" });

	const createPause = api.createPause();
	api.mockFirst("receipts.add", async () => {
		await createPause.promise;
		return {
			id: receiptId,
			createdAt: fixedTime,
			participants: [],
			items: [],
			payers: [],
		};
	});
	const buttonWithLoader = withLoader(addButton);
	await expect(buttonWithLoader).toBeHidden();
	await snapshotQueries(
		async () => {
			await addButton.click();
			await verifyToastTexts(`Adding receipt "${receiptName}"..`);
		},
		{ name: "loading" },
	);
	await expect(addButton).toBeDisabled();
	await expect(buttonWithLoader).toBeVisible();
	const inputs = await page.locator("input").all();
	for (const input of inputs) {
		await expect(input).toBeDisabled();
	}

	api.mockFirst("receipts.get", () => ({
		id: receiptId,
		debts: { direction: "outcoming", debts: [] },
		name: receiptName,
		currencyCode: receiptCurrencyCode,
		issued: receiptDate,
		createdAt: fixedTime,
		participants: [],
		items: [],
		payers: [],
		ownerPeerId: selfPeer.id,
		selfPeerId: selfPeer.id,
	}));
	await snapshotQueries(
		async () => {
			createPause.resolve();
			await awaitCacheKey("receipts.add");
			await verifyToastTexts(`Receipt "${receiptName}" added`);
		},
		{ name: "success", blacklistKeys: "peers.get" },
	);
	await page.expectUrl({ to: "/receipts/$id", params: { id: receiptId } });
});

test("Failed populated submission retains the editable draft", async ({
	api,
	mockBase,
	page,
	faker,
	nameInput,
	addButton,
	addItemButton,
	fillForm,
	addItemForm,
	saveItemButton,
	itemCards,
	warningSection,
	verifyToastTexts,
	awaitCacheKey,
}) => {
	await mockBase();
	const receiptName = faker.lorem.words();
	const itemName = faker.commerce.productName();
	await page.navigate({ to: "/receipts/add" });
	await nameInput.fill(receiptName);
	await addItemButton.click();
	await fillForm({
		name: itemName,
		price: faker.number.int({ min: 5, max: 30 }),
	});
	await saveItemButton.click();
	const pause = api.createPause();
	api.mockFirst("receipts.add", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: "Please retry draft" });
	});
	await addButton.click();
	await awaitCacheKey("receipts.add", { pending: 1 });
	const controls = [
		getItemNameInput(addItemForm),
		getItemNameInput(itemCards),
		getItemPriceInput(itemCards),
		getItemQuantityInput(itemCards),
		itemCards.getByTestId("receipt-item-menu"),
		itemCards.getByRole("button", { name: "Choose a payer" }),
		itemCards.getByRole("button", { name: "Choose consumers" }),
		page.getByRole("button", { name: "Add participants" }),
	];
	for (const control of controls) {
		await expect(control).toBeDisabled();
	}
	pause.resolve();
	await awaitCacheKey("receipts.add", { error: 1 });
	await verifyToastTexts(`Error adding "${receiptName}": Please retry draft`);
	await page.expectUrl({ to: "/receipts/add" });
	await expect(nameInput).toHaveValue(receiptName);
	await expect(itemCards).toHaveCount(1);
	await expect(warningSection).toContainText(itemName);
	await expect(addButton).toBeEnabled();
	for (const control of controls) {
		await expect(control).toBeEnabled();
	}
});

test.describe("Draft form", () => {
	test("Changing currency rescales added items but resets only the unfinished price", async ({
		page,
		mockBase,
		faker,
		fillCurrency,
		currencyInput,
		addItemButton,
		fillForm,
		saveItemButton,
		itemName,
		itemPrice,
		itemQuantity,
		warningSection,
	}) => {
		const pick = (digits: number) =>
			faker.helpers.arrayElement(
				CURRENCY_CODES.filter((code) => currencyDigits(code) === digits),
			);
		const initial = pick(2);
		const target = pick(3);
		await mockBase();
		await page.navigate({ to: "/receipts/add" });
		await fillCurrency(currencyInput, initial);
		await addItemButton.click();
		await fillForm({ name: faker.commerce.productName(), price: 1.25 });
		await saveItemButton.click();
		await expect(warningSection).toContainText(
			await formatBrowserCurrency(page, initial, 125n),
		);
		const name = faker.commerce.productName();
		await fillForm({ name, price: 2.75, quantity: 3 });
		await expect(saveItemButton).toBeEnabled();
		await fillCurrency(currencyInput, target);
		await expect(warningSection).toContainText(
			await formatBrowserCurrency(page, target, 1250n),
		);
		await expect(itemName).toHaveValue(name);
		await expect(itemQuantity).toHaveValue("3");
		await expect(itemPrice).toHaveValue("0");
		await expect(saveItemButton).toBeDisabled();
		await itemPrice.fill("2.75");
		await itemPrice.press("Tab");
		const whole = pick(0);
		await fillCurrency(currencyInput, whole);
		await expect(warningSection).toContainText(
			await formatBrowserCurrency(page, whole, 1n),
		);
		await expect(itemPrice).toHaveValue("0");
	});

	test("Saving an unassigned item shows the warning and resets the builder", async ({
		mockBase,
		page,
		faker,
		addItemButton,
		fillForm,
		saveItemButton,
		itemCards,
		itemName,
		itemPrice,
		itemQuantity,
		addItemForm,
		warningSection,
	}) => {
		await mockBase();
		const name = faker.commerce.productName();
		await page.navigate({ to: "/receipts/add" });
		await addItemButton.click();
		await fillForm({ name, price: faker.number.int({ min: 2, max: 50 }) });
		await saveItemButton.click();
		await expect(itemCards).toHaveCount(1);
		await expect(warningSection).toContainText(name);
		await expect(itemName).toHaveValue("");
		await expect(itemPrice).toHaveValue("0");
		await expect(itemQuantity).toHaveValue("1");
		await expect(addItemForm).toBeVisible();
	});

	test("Removing an unconsumed item updates the warning immediately", async ({
		mockBase,
		page,
		faker,
		addItemButton,
		fillForm,
		saveItemButton,
		itemCards,
		warningSection,
		modal,
	}) => {
		await mockBase();
		const firstName = faker.commerce.productName();
		const secondName = faker.commerce.productName();
		await page.navigate({ to: "/receipts/add" });
		await addItemButton.click();
		await fillForm({
			name: firstName,
			price: faker.number.int({ min: 5, max: 30 }),
		});
		await saveItemButton.click();
		await fillForm({
			name: secondName,
			price: faker.number.int({ min: 5, max: 30 }),
		});
		await saveItemButton.click();
		await itemCards.first().getByTestId("receipt-item-menu").click();
		await page.getByText("Remove item").click();
		await expect(itemCards).toHaveCount(1);
		await expect(warningSection).toContainText(secondName);
		await expect(warningSection).not.toContainText(firstName);
		await expect(modal("Remove modal")).toBeHidden();
	});

	test("Replacing the first item keeps later items independently editable and removable", async ({
		mockBase,
		page,
		addItemButton,
		fillForm,
		saveItemButton,
		itemCards,
		warningSection,
	}) => {
		await mockBase();
		await page.navigate({ to: "/receipts/add" });
		await addItemButton.click();
		const addItem = async (name: string) => {
			await fillForm({ name, price: 10 });
			await saveItemButton.click();
		};
		const removeItem = async (index: number) => {
			await itemCards.nth(index).getByTestId("receipt-item-menu").click();
			await page.getByText("Remove item").click();
		};
		await addItem("Fries");
		await addItem("Salad");
		await removeItem(0);
		await addItem("Pizza");
		const name = getItemNameInput(itemCards.last());
		await name.fill("Margherita");
		await name.press("Tab");
		await expect(warningSection).toContainText("Margherita");
		await expect(warningSection).toContainText("Salad");
		await removeItem(1);
		await expect(itemCards).toHaveCount(1);
		await expect(getItemNameInput(itemCards)).toHaveValue("Salad");
	});

	test("Adding self explicitly shows one editor row", async ({
		mockBase,
		page,
		participantSuggestion,
		participantRow,
		participantRows,
	}) => {
		const { peer: self } = await mockBase();
		await page.navigate({ to: "/receipts/add" });
		await page.getByRole("button", { name: "Add participants" }).click();
		await participantSuggestion.getByRole("combobox").click();
		await page
			.getByRole("option", { includeHidden: true })
			.filter({ visible: true })
			.first()
			.click();
		await participantSuggestion.getByRole("combobox").press("Escape");
		await expect(participantRows).toHaveCount(1);
		await participantRow(self.name).getByTestId("user-avatar").click();
		await expect(
			participantRow(self.name).getByRole("button", { name: "Pick role" }),
		).toContainText("Editor");
	});

	test("Suggested peers are selected once and previewed", async ({
		mockBase,
		page,
		selectParticipant,
		participantRows,
		participantsPicker,
		participantsPreview,
	}) => {
		const { peers } = await mockBase();
		await page.navigate({ to: "/receipts/add" });
		await page.getByRole("button", { name: "Add participants" }).click();
		for (const peer of peers) {
			await selectParticipant(peer.name);
		}
		await expect(participantRows).toHaveCount(peers.length);
		await participantsPicker.getByRole("button", { name: "Close" }).click();
		await expect(participantsPicker).toBeHidden();
		await expect(participantsPreview).toBeVisible();
	});

	test("Removing a zero-balance peer is immediate and permits re-adding", async ({
		mockBase,
		page,
		selectParticipant,
		participantRows,
		participantRow,
		modal,
	}) => {
		const {
			peers: [firstPeer],
		} = await mockBase();
		assert.ok(firstPeer);
		await page.navigate({ to: "/receipts/add" });
		await page.getByRole("button", { name: "Add participants" }).click();
		await selectParticipant(firstPeer.name);
		await participantRow(firstPeer.name).getByTestId("user-avatar").click();
		await participantRow(firstPeer.name).getByTestId("remove-button").click();
		await expect(participantRows).toHaveCount(0);
		await expect(modal("Remove modal")).toBeHidden();
		await selectParticipant(firstPeer.name);
		await expect(participantRows).toHaveCount(1);
	});

	test("A consumed draft item is removed without confirmation", async ({
		mockBase,
		page,
		faker,
		addItemButton,
		fillForm,
		saveItemButton,
		itemCards,
		warningSection,
		selectParticipant,
		participantRow,
		participantsPicker,
		modal,
	}) => {
		const {
			peers: [firstPeer, secondPeer],
		} = await mockBase();
		assert.ok(firstPeer);
		assert.ok(secondPeer);
		await page.navigate({ to: "/receipts/add" });
		await addItemButton.click();
		await fillForm({
			name: faker.commerce.productName(),
			price: faker.number.int({ min: 2, max: 30 }),
		});
		await saveItemButton.click();
		await page.getByRole("button", { name: "Add participants" }).click();
		await selectParticipant(firstPeer.name);
		await selectParticipant(secondPeer.name);
		await participantRow(firstPeer.name).getByTestId("user-avatar").click();
		await participantsPicker.getByRole("button", { name: "Close" }).click();
		const card = itemCards.first();
		await card.getByRole("button", { name: "Consumed by everyone" }).click();
		await expect(warningSection).not.toBeAttached();
		await card.getByTestId("receipt-item-menu").click();
		await page.getByText("Remove item").click();
		await expect(itemCards).toHaveCount(0);
		await expect(modal("Remove modal")).toBeHidden();
	});
});

test("Complete draft submits only surviving edited data and navigates to the created receipt", async ({
	api,
	mockBase,
	faker,
	page,
	nameInput,
	dateInput,
	fillDate,
	currencyInput,
	fillCurrency,
	addItemButton,
	fillForm,
	saveItemButton,
	snapshotQueries,
	itemCards,
	participantsPicker,
	participantsPreview,
	participantRow,
	participantSuggestion,
	selectParticipant,
	addButton,
	awaitCacheKey,
	verifyToastTexts,
}) => {
	const { peer: self, peers } = await mockBase();
	const receiptId = faker.string.uuid();
	const nextName = faker.commerce.productName();
	const originalPrice = faker.number.int({ min: 10, max: 30 });
	const nextPrice = originalPrice + 3;
	const firstQuantity = faker.number.int({ min: 2, max: 5 });
	const nextQuantity = firstQuantity + 1;
	const items = defaultGenerateReceiptItems({ faker });
	const receiptName = faker.lorem.words();
	const currencyCode = generateCurrencyCode(faker);
	const pause = api.createPause();
	api.mockFirst("receipts.add", async ({ input }) => {
		await pause.promise;
		const createdAt = fixedTime;
		return {
			id: receiptId,
			createdAt,
			items: (input.items ?? []).map((item) => ({
				id: faker.string.uuid(),
				createdAt,
				consumers: (item.consumers ?? []).map(({ peerId }) => ({
					peerId,
					createdAt,
				})),
				payers: (item.payers ?? []).map(({ peerId }) => ({
					peerId,
					createdAt,
				})),
			})),
			participants: (input.participants ?? []).map(() => ({ createdAt })),
			payers: (input.payers ?? []).map(({ peerId }) => ({ peerId, createdAt })),
		};
	});
	api.mockFirst("receipts.get", () => ({
		id: receiptId,
		debts: { direction: "outcoming", debts: [] },
		name: "-",
		currencyCode,
		issued: fixedTime.toPlainDate(),
		createdAt: fixedTime,
		participants: [],
		items: [],
		payers: [],
		ownerPeerId: self.id,
		selfPeerId: self.id,
	}));

	await page.navigate({ to: "/receipts/add" });
	await nameInput.fill(receiptName);
	const dateField = dateInput("Issued on");
	await fillDate(dateField, fixedTime.toPlainDate().add({ months: 1 }));
	await fillCurrency(currencyInput, currencyCode);
	await addItemButton.click();
	for (const item of items) {
		await fillForm({
			name: item.name,
			price: bigIntToNumber(item.price, currencyDigits(currencyCode)),
			quantity: item.quantity,
		});
		await saveItemButton.click();
	}
	const first = itemCards.first();
	for (const [field, value] of [
		[getItemNameInput(first), nextName],
		[getItemPriceInput(first), String(nextPrice)],
		[getItemQuantityInput(first), String(nextQuantity)],
	] as const) {
		await field.fill(value);
		await field.press("Tab");
	}

	await page.getByRole("button", { name: "Add participants" }).click();
	await expect(participantSuggestion).toBeVisible();
	for (const peer of peers.slice(0, 2)) {
		await selectParticipant(peer.name);
	}
	await expect(participantsPreview).toBeVisible();
	assert.ok(peers[0]);
	const firstPeerRow = participantRow(peers[0].name);
	await firstPeerRow.getByTestId("user-avatar").click();
	await firstPeerRow.getByRole("button", { name: "Pick role" }).click();
	await page
		.getByRole("option", { includeHidden: true })
		.filter({ visible: true, hasText: "Viewer" })
		.click();
	await firstPeerRow.getByRole("button", { name: "+ payer" }).click();
	const payerPart = firstPeerRow.getByRole("textbox", {
		name: "Item payer part",
	});
	await payerPart.fill("2");
	await payerPart.press("Tab");

	await participantsPicker.getByRole("button", { name: "Close" }).click();
	await expect(participantsPicker).toBeHidden();
	await first.getByRole("button", { name: "Consumed by everyone" }).click();
	await first.getByRole("button", { name: "1 / 2" }).first().click();
	const consumerPart = first.getByRole("textbox", {
		name: "Item consumer part",
	});
	await consumerPart.fill("2");
	await consumerPart.press("Tab");
	await snapshotQueries(
		async () => {
			await addButton.click();
			await awaitCacheKey("receipts.add", { pending: 1 });
			await verifyToastTexts(`Adding receipt "${receiptName}"..`);
			await expect(participantsPreview).toBeDisabled();
			await expect(first.getByTestId("part-buttons-up").first()).toBeDisabled();
			await expect(
				first.getByTestId("part-buttons-down").first(),
			).toBeDisabled();
		},
		{
			name: "populated-loading",
			blacklistKeys: ["peers.get", "peers.suggestTop"],
		},
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await verifyToastTexts(`Receipt "${receiptName}" added`);
			await page.expectUrl({ to: "/receipts/$id", params: { id: receiptId } });
		},
		{
			name: "populated",
			blacklistKeys: ["peers.get", "peers.suggestTop"],
		},
	);
});
