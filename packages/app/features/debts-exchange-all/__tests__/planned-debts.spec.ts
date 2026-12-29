import { TRPCError } from "@trpc/server";
import assert from "node:assert";
import { fromEntries } from "remeda";

import { exchangeAmount } from "~app/features/debts-exchange-all/utils";
import { formatCurrency, getCurrencySymbol } from "~app/utils/currency";
import { MAX_DEBT_NOTE_LENGTH } from "~app/utils/validation";
import { fixedTime, localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateDebts } from "~tests/frontend/generators/debts";
import {
	generateCurrencyCode,
	generateCurrencyCodes,
} from "~tests/frontend/generators/utils";

import { exchangeError, test } from "./planned-debts.utils";
import { getPlannedDebtsAmount } from "./utils";

test.describe("Form", () => {
	test("Limits the conversion note when many currencies are exchanged", async ({
		api,
		faker,
		mockBase,
		page,
		plannedDebtsForm,
	}) => {
		const { debtPeer } = await mockBase();
		const [from, ...sources] = generateCurrencyCodes(faker, 21);
		assert.ok(from);
		api.mockFirst("debts.getAllPeer", {
			items: sources.map((currencyCode) => ({
				currencyCode,
				sum: 100_000_000_000n,
			})),
		});
		api.mockFirst(
			"currency.rates",
			fromEntries(sources.map((code) => [code, 1] as const)),
		);
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from },
		});
		const note = await plannedDebtsForm
			.getByText(/^Converted from /)
			.first()
			.textContent();
		assert.ok(note);
		expect(Array.from(note)).toHaveLength(MAX_DEBT_NOTE_LENGTH);
		expect(note).toMatch(/…$/);
	});

	test("Disables settlement when a conversion rounds to zero", async ({
		api,
		page,
		faker,
		mockBase,
		sendButton,
	}) => {
		const [from, currencyCode] = generateCurrencyCodes(faker, 2);
		assert.ok(from && currencyCode);
		const { debtPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [{ currencyCode, sum: 1n }],
		});
		api.mockFirst("currency.rates", { [currencyCode]: 30_000 });
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from },
		});
		await expect(sendButton).toBeDisabled();
	});

	test("Blocks an oversized target total until the rates are corrected", async ({
		api,
		page,
		mockBase,
		rateInput,
		sendButton,
	}) => {
		const { debtPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [
				{ currencyCode: "EUR", sum: 5_000_000_000_000n },
				{ currencyCode: "GBP", sum: 5_000_000_000_000n },
			],
		});
		api.mockFirst("currency.rates", { EUR: 0.000001, GBP: 0.000001 });
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: "USD" },
		});
		await expect(sendButton).toBeDisabled();
		await rateInput("EUR").fill("2");
		await rateInput("EUR").press("Tab");
		await expect(sendButton).toBeEnabled();
	});

	test("Blocks an oversized source balance even when the target fits", async ({
		api,
		page,
		mockBase,
		sendButton,
	}) => {
		const { debtPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [{ currencyCode: "EUR", sum: -(2n ** 63n) }],
		});
		api.mockFirst("currency.rates", { EUR: 2 });
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: "USD" },
		});
		await expect(sendButton).toBeDisabled();
	});

	test("Opposite half-cent conversions round equally and cancel out", async ({
		api,
		mockBase,
		page,
		plannedDebtsForm,
		sendButton,
	}) => {
		const { debtPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [
				{ currencyCode: "EUR", sum: 1025n },
				{ currencyCode: "GBP", sum: -1025n },
				{ currencyCode: "CAD", sum: -201n },
				{ currencyCode: "CHF", sum: 201n },
			],
		});
		api.mockFirst("currency.rates", { EUR: 2, GBP: 2, CAD: 2, CHF: 2 });
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: "USD" },
		});
		for (const amount of ["$5.13", "-$5.13", "$1.01", "-$1.01"]) {
			await expect(
				plannedDebtsForm
					.getByText(`Converted to ${amount}`, { exact: true })
					.first(),
			).toBeVisible();
		}
		await expect(
			plannedDebtsForm.getByText("$0.00", { exact: true }),
		).toBeVisible();
		await expect(sendButton).toBeEnabled();
	});

	test("Prefills rates and computes amounts and notes", async ({
		page,
		mockDebts,
		rateInput,
		plannedDebtsForm,
		snapshotQueries,
	}) => {
		const { debtPeer, debts, rates } = await mockDebts();
		assert.ok(debts[0]);
		const fromCurrencyCode = debts[0].currencyCode;
		await snapshotQueries(
			() =>
				page.navigate({
					to: "/debts/peer/$id/exchange/all",
					params: { id: debtPeer.id },
					search: { from: fromCurrencyCode },
				}),
			{
				blacklistKeys: ["peers.get"],
			},
		);

		const rowDebts = debts.filter(
			(debt) => debt.sum !== 0n && debt.currencyCode !== fromCurrencyCode,
		);
		// oxlint-disable-next-line typescript/await-thenable
		for await (const { currencyCode, sum } of rowDebts) {
			const rate = rates[currencyCode];
			assert.ok(rate);
			await expect(rateInput(currencyCode)).toHaveValue(rate.toString());
			await expect(
				plannedDebtsForm.getByText(
					formatCurrency(localSettings.locale, currencyCode, -sum),
					{ exact: true },
				),
			).toBeVisible();
			const convertedAmount = -exchangeAmount(
				sum,
				currencyCode,
				fromCurrencyCode,
				rate,
			);
			await expect(
				plannedDebtsForm
					.getByText(
						`Converted to ${
							convertedAmount === 0n
								? getCurrencySymbol(localSettings.locale, fromCurrencyCode)
								: formatCurrency(
										localSettings.locale,
										fromCurrencyCode,
										convertedAmount,
									)
						}`,
					)
					.first(),
			).toBeVisible();
		}
		const totalAmount = rowDebts.reduce((acc, { currencyCode, sum }) => {
			const rate = rates[currencyCode] ?? 0;
			return acc + exchangeAmount(sum, currencyCode, fromCurrencyCode, rate);
		}, 0n);
		await expect(
			plannedDebtsForm.getByText(
				formatCurrency(localSettings.locale, fromCurrencyCode, totalAmount),
				{ exact: true },
			),
		).toBeVisible();
		await expect(
			plannedDebtsForm
				.getByText(
					`Converted from ${rowDebts
						.map(({ currencyCode, sum }) =>
							formatCurrency(localSettings.locale, currencyCode, sum),
						)
						.join(", ")}`,
				)
				.first(),
		).toBeVisible();
	});

	test("Shows a validation error for a zero rate and disables submit", async ({
		mockDebts,
		rateInput,
		sendButton,
		page,
	}) => {
		const { debtPeer, debts } = await mockDebts();
		assert.ok(debts[0]);
		const fromCurrencyCode = debts[0].currencyCode;
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: fromCurrencyCode },
		});

		const rowDebt = debts.find(
			(debt) => debt.sum !== 0n && debt.currencyCode !== fromCurrencyCode,
		);
		assert.ok(rowDebt);
		await rateInput(rowDebt.currencyCode).fill("0");
		await rateInput(rowDebt.currencyCode).press("Tab");

		await expect(
			page.getByText("Currency rate should be non-zero"),
		).toBeVisible();
		await expect(sendButton).toBeDisabled();
	});

	test("Switching targets resets edited rates and validation", async ({
		api,
		mockBase,
		page,
		rateInput,
		currencyGroupButtonByCode,
		sendButton,
	}) => {
		const { debtPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [
				{ currencyCode: "EUR", sum: 4000n },
				{ currencyCode: "USD", sum: 10_000n },
			],
		});
		api.mockFirst("currency.rates", ({ input }) =>
			fromEntries(
				input.to.map((code) => [code, code === "USD" ? 1.25 : 0.8] as const),
			),
		);
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: "USD" },
		});
		await rateInput("EUR").fill("0");
		await rateInput("EUR").press("Tab");
		await expect(sendButton).toBeDisabled();
		await currencyGroupButtonByCode("EUR").click();
		await expect(rateInput("USD")).toHaveValue("1.25");
		await expect(sendButton).toBeEnabled();
		await currencyGroupButtonByCode("USD").click();
		await expect(rateInput("EUR")).toHaveValue("0.8");
		await expect(sendButton).toBeEnabled();

		const amounts: Record<string, bigint> = {};
		api.mockFirst("debts.getByPeerPaged", { items: [], count: 0, cursor: 0 });
		api.mockFirst("debts.add", ({ input }) => {
			amounts[input.currencyCode] = input.amount;
			return {
				id: `exchange-debt-${input.currencyCode}`,
				updatedAt: fixedTime,
				reverseAccepted: false,
			};
		});
		await sendButton.click();
		await page.expectUrl({
			to: "/debts/peer/$id",
			params: { id: debtPeer.id },
		});
		expect(amounts).toEqual({ EUR: -4000n, USD: 5000n });
	});

	test("Renders rows in the sorted order of currencies", async ({
		page,
		faker,
		mockDebts,
		plannedDebtsForm,
	}) => {
		const currencyCodes = generateCurrencyCodes(faker, {
			min: 3,
			max: 6,
		}).toSorted();
		const { debtPeer, debts, rates } = await mockDebts({
			generateDebts: (opts) =>
				defaultGenerateDebts({ ...opts, amount: currencyCodes.length }).map(
					(debt, index) => {
						const currencyCode = currencyCodes[index];
						assert.ok(currencyCode);
						return {
							...debt,
							currencyCode,
							amount: BigInt(
								faker.number.int({ min: -1_000_000, max: 1_000_000 }),
							),
						};
					},
				),
		});
		assert.ok(debts[0]);
		const fromCurrencyCode = debts[0].currencyCode;
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: fromCurrencyCode },
		});

		await expect(plannedDebtsForm.getByRole("textbox")).toHaveCount(
			currencyCodes.length - 1,
		);
		const inputLabels = await plannedDebtsForm
			.getByRole("textbox")
			.evaluateAll((elements) =>
				elements.map((element) => element.getAttribute("aria-label")),
			);
		const otherCodes = currencyCodes.filter(
			(code) => code !== fromCurrencyCode,
		);
		expect(inputLabels).toEqual(otherCodes);
		const totalAmount = otherCodes.reduce((acc, currencyCode) => {
			const rate = rates[currencyCode];
			assert.ok(rate);
			const debt = debts.find(
				(lookupDebt) => lookupDebt.currencyCode === currencyCode,
			);
			assert.ok(debt);
			return (
				acc + exchangeAmount(debt.sum, currencyCode, fromCurrencyCode, rate)
			);
		}, 0n);
		await expect(
			plannedDebtsForm.getByText(
				formatCurrency(localSettings.locale, fromCurrencyCode, totalAmount),
				{ exact: true },
			),
		).toBeVisible();
	});

	test("Hides resolved currencies", async ({
		page,
		mockDebts,
		rateInput,
		plannedDebtsForm,
	}) => {
		const { debtPeer, debts } = await mockDebts({
			generateDebts: (opts) =>
				defaultGenerateDebts({ ...opts, amount: 4 }).map((debt, index) =>
					index < 2
						? {
								...debt,
								currencyCode: "CHF",
								amount: index === 0 ? 10_000n : -10_000n,
							}
						: debt,
				),
		});
		assert.ok(debts[2]);
		const fromCurrencyCode = debts[2].currencyCode;
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: fromCurrencyCode },
		});

		const resolvedDebt = debts.find((debt) => debt.sum === 0n);
		assert.ok(resolvedDebt, "Expected a resolved debt");
		await expect(rateInput(resolvedDebt.currencyCode)).not.toBeAttached();
		await expect(plannedDebtsForm.getByRole("textbox")).toHaveCount(
			debts.filter(
				(debt) => debt.sum !== 0n && debt.currencyCode !== fromCurrencyCode,
			).length,
		);
	});

	test("Shows only the selected currency when the peer has no debts", async ({
		page,
		mockDebts,
		plannedDebtsForm,
		sendButton,
		snapshotQueries,
		faker,
	}) => {
		const { debtPeer } = await mockDebts({ generateDebts: () => [] });
		await snapshotQueries(
			() =>
				page.navigate({
					to: "/debts/peer/$id/exchange/all",
					params: { id: debtPeer.id },
					search: { from: generateCurrencyCode(faker) },
				}),
			{ blacklistKeys: "peers.get" },
		);

		await expect(plannedDebtsForm.getByRole("textbox")).toHaveCount(0);
		await expect(sendButton).toBeDisabled();
	});
});

test.describe("Mutations", () => {
	test("Settles the sources without adding a zero destination debt", async ({
		api,
		mockBase,
		page,
		sendButton,
		verifyToastTexts,
		snapshotQueries,
	}) => {
		const { debtPeer } = await mockBase();
		api.mockFirst("debts.getAllPeer", {
			items: [
				{ currencyCode: "EUR", sum: 2000n },
				{ currencyCode: "GBP", sum: -3000n },
			],
		});
		api.mockFirst("currency.rates", { EUR: 2, GBP: 3 });
		api.mockFirst("debts.getByPeerPaged", { items: [], count: 0, cursor: 0 });
		api.mockFirst("debts.add", ({ input }) => ({
			id: `exchange-debt-${input.currencyCode}`,
			updatedAt: fixedTime,
			reverseAccepted: false,
		}));
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: "USD" },
		});
		await snapshotQueries(
			async () => {
				await sendButton.click();
				await verifyToastTexts("2 debts added");
				await page.expectUrl({
					to: "/debts/peer/$id",
					params: { id: debtPeer.id },
				});
			},
			{
				blacklistKeys: [
					"currency.rates",
					"debts.getByPeerPaged",
					"debts.getAllPeer",
				],
			},
		);
	});

	test("Partial exchange retries only the failed currency before navigating", async ({
		api,
		page,
		openExchangeForRetry,
		sendButton,
		retryButton,
		errorMessage,
		plannedDebtsForm,
		rateInput,
		currencyGroupButton,
		suspendedOverlay,
		withLoader,
		awaitCacheKey,
		verifyToastTexts,
		snapshotQueries,
	}) => {
		const id = await openExchangeForRetry();
		await snapshotQueries(
			async () => {
				await sendButton.click();
				await awaitCacheKey("debts.add", { success: 2, error: 1 });
				await verifyToastTexts(["2 debts added", exchangeError]);
				await expect(errorMessage()).not.toBeAttached();
				await expect(plannedDebtsForm).toBeVisible();
				await expect(rateInput("GBP")).toBeDisabled();
				await expect(currencyGroupButton.last()).toBeDisabled();
				await expect(sendButton).not.toBeAttached();
				await expect(suspendedOverlay).toBeVisible();
				await expect(retryButton).toBeEnabled();
				await page.expectUrl({
					to: "/debts/peer/$id/exchange/all",
					params: { id },
					search: { from: "USD" },
				});
			},
			{ name: "partial" },
		);

		api.clearActions();
		const retryPause = api.createPause();
		api.mockFirst("debts.add", async ({ next }) => {
			await retryPause.promise;
			return next();
		});
		await retryButton.click();
		await expect(withLoader(suspendedOverlay)).toBeVisible();
		await expect(retryButton).not.toBeAttached();
		await expect(plannedDebtsForm).toBeVisible();
		await expect(rateInput("GBP")).toBeDisabled();
		await expect(currencyGroupButton.first()).toBeDisabled();
		await expect(currencyGroupButton.last()).toBeDisabled();
		await expect(sendButton).toBeDisabled();
		retryPause.resolve();
		await page.expectUrl({ to: "/debts/peer/$id", params: { id } });
		await verifyToastTexts("Debt added");
		const actions = await api.getActions();
		const writes = actions
			.filter(([, key]) => key === "debts.add")
			.map((action) => action[2]);
		expect(writes).toEqual([
			expect.objectContaining({
				peerId: id,
				currencyCode: "GBP",
				amount: -1200n,
			}),
		]);
	});

	test("Each retry drops debts that succeeded on the previous attempt", async ({
		api,
		page,
		openExchangeForRetry,
		sendButton,
		retryButton,
		verifyToastTexts,
	}) => {
		const id = await openExchangeForRetry("USD");
		const currencies: string[] = [];
		let failGbp = true;
		api.mockFirst("debts.add", ({ input, next }) => {
			currencies.push(input.currencyCode);
			if (failGbp && input.currencyCode === "GBP") {
				throw new TRPCError({ code: "FORBIDDEN", message: exchangeError });
			}
			return next();
		});

		await sendButton.click();
		await verifyToastTexts(["Debt added", "Error adding 2 debts"]);
		expect(currencies.splice(0).toSorted()).toEqual(["EUR", "GBP", "USD"]);

		await retryButton.click();
		await verifyToastTexts([
			"Debt added",
			`Error adding debt: ${exchangeError}`,
		]);
		expect(currencies.splice(0).toSorted()).toEqual(["GBP", "USD"]);

		failGbp = false;
		await retryButton.click();
		await page.expectUrl({ to: "/debts/peer/$id", params: { id } });
		await verifyToastTexts("Debt added");
		expect(currencies).toEqual(["GBP"]);
	});

	test("An exchange with one unconfirmed write cannot be retried", async ({
		api,
		page,
		openExchangeForRetry,
		sendButton,
		retryButton,
	}) => {
		await openExchangeForRetry();
		api.mockFirst("debts.add", ({ input, next }) => {
			if (input.currencyCode === "GBP") {
				throw new TRPCError({ code: "TIMEOUT" });
			}
			return next();
		});
		await sendButton.click();
		await expect(
			page.getByRole("alert", {
				name: "Some debts may already have been saved",
			}),
		).toBeVisible();
		await expect(sendButton).not.toBeAttached();
		await expect(retryButton).not.toBeAttached();
	});

	test("An exchange still retries only the failed currency after mutation cache expiry", async ({
		api,
		page,
		openExchangeForRetry,
		sendButton,
		retryButton,
		plannedDebtsForm,
		verifyToastTexts,
	}) => {
		await page.clock.install();
		const id = await openExchangeForRetry();
		const currencies: string[] = [];
		api.mockFirst("debts.add", ({ input, next }) => {
			currencies.push(input.currencyCode);
			return next();
		});
		await sendButton.click();
		await verifyToastTexts(["2 debts added", exchangeError]);
		await expect(retryButton).toBeEnabled();

		await page.clock.fastForward("05:01");
		await expect(sendButton).not.toBeAttached();
		await expect(plannedDebtsForm.getByRole("textbox").first()).toBeDisabled();
		await retryButton.click();
		await page.expectUrl({ to: "/debts/peer/$id", params: { id } });
		expect(currencies).toEqual(["EUR", "GBP", "USD", "GBP"]);
	});

	test("Retries the original destination amount after all sources are settled", async ({
		api,
		page,
		openExchangeForRetry,
		sendButton,
		retryButton,
		errorMessage,
		awaitCacheKey,
		verifyToastTexts,
	}) => {
		const id = await openExchangeForRetry("USD");
		api.clearActions();
		await sendButton.click();
		await awaitCacheKey("debts.add", { success: 2, error: 1 });
		await verifyToastTexts(["2 debts added", "Could not convert USD"]);
		await expect(errorMessage()).not.toBeAttached();
		await expect(retryButton).toBeEnabled();
		const actionsAfterSubmit = await api.getActions();
		expect(actionsAfterSubmit.map(([, key]) => key)).not.toContain(
			"currency.rates",
		);
		const unmockError = api.mockFirst("debts.add", () => {
			throw new TRPCError({ code: "FORBIDDEN", message: "Retry failed" });
		});
		api.clearActions();
		await retryButton.click();
		await verifyToastTexts("Error adding debt: Retry failed");
		await expect(retryButton).toBeEnabled();
		unmockError();
		await retryButton.click();
		await page.expectUrl({ to: "/debts/peer/$id", params: { id } });
		await verifyToastTexts("Debt added");
		const actions = await api.getActions();
		const writes = actions
			.filter(([, key]) => key === "debts.add")
			.map((action) => action[2]);
		const destination = expect.objectContaining({
			peerId: id,
			currencyCode: "USD",
			amount: 1400n,
		});
		expect(writes).toEqual([destination, destination]);
	});

	test("Shows loading state and sends each debt", async ({
		api,
		page,
		mockDebts,
		sendButton,
		withLoader,
		suspendedOverlay,
		plannedDebtsForm,
		verifyToastTexts,
	}) => {
		const { debtPeer, debts } = await mockDebts();
		const createPause = api.createPause();
		api.mockFirst("debts.add", async () => {
			await createPause.promise;
			return {
				id: "test-debt-id",
				updatedAt: fixedTime,
				reverseAccepted: false,
			};
		});
		assert.ok(debts[0]);
		const fromCurrencyCode = debts[0].currencyCode;
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: fromCurrencyCode },
		});

		const plannedDebtsAmount = getPlannedDebtsAmount(debts, fromCurrencyCode);
		await sendButton.click();
		await verifyToastTexts(
			plannedDebtsAmount === 1
				? "Adding debt.."
				: `Adding ${plannedDebtsAmount} debts..`,
		);
		await expect(withLoader(suspendedOverlay)).toBeVisible();
		await expect(plannedDebtsForm.getByRole("textbox").first()).toBeDisabled();
		await expect(sendButton).toBeDisabled();
	});

	test("Submits all debts and navigates to the peer page", async ({
		api,
		mockDebts,
		sendButton,
		awaitCacheKey,
		verifyToastTexts,
		snapshotQueries,
		page,
	}) => {
		const { debtPeer, debts } = await mockDebts();
		api.mockFirst("debts.add", () => ({
			id: "test-debt-id",
			updatedAt: fixedTime,
			reverseAccepted: false,
		}));
		assert.ok(debts[0]);
		const fromCurrencyCode = debts[0].currencyCode;
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: fromCurrencyCode },
		});

		api.mockFirst("debts.getAllPeer", { items: [] });
		api.mockFirst("debts.getByPeerPaged", { items: [], count: 0, cursor: 0 });

		const plannedDebtsAmount = getPlannedDebtsAmount(debts, fromCurrencyCode);
		await snapshotQueries(
			async () => {
				await sendButton.click();
				await awaitCacheKey("debts.add", plannedDebtsAmount);
				await verifyToastTexts(
					plannedDebtsAmount === 1
						? "debt added"
						: `${plannedDebtsAmount} debts added`,
				);
			},
			{
				blacklistKeys: [
					"debts.getAllPeer",
					"debts.getByPeerPaged",
					"currency.rates",
				],
			},
		);
		await page.expectUrl({
			to: "/debts/peer/$id",
			params: { id: debtPeer.id },
		});
	});

	test("Keeps the form editable after all writes fail", async ({
		api,
		page,
		mockDebts,
		sendButton,
		retryButton,
		errorMessage,
		plannedDebtsForm,
		awaitCacheKey,
		verifyToastTexts,
		snapshotQueries,
	}) => {
		const { debtPeer, debts } = await mockDebts();
		const mockErrorMessage = `Mock "debts.add" error`;
		api.mockFirst("debts.add", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});
		assert.ok(debts[0]);
		const fromCurrencyCode = debts[0].currencyCode;
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
			search: { from: fromCurrencyCode },
		});

		const plannedDebtsAmount = getPlannedDebtsAmount(debts, fromCurrencyCode);
		await snapshotQueries(
			async () => {
				await sendButton.click();
				await awaitCacheKey("debts.add", { error: plannedDebtsAmount });
				await verifyToastTexts(mockErrorMessage);
			},
			{ name: "error" },
		);
		await expect(errorMessage()).not.toBeAttached();
		await expect(plannedDebtsForm.getByRole("textbox").first()).toBeEditable();
		await expect(sendButton).toHaveText("Send debts");
		await expect(sendButton).toBeEnabled();
		await expect(retryButton).not.toBeAttached();
	});
});

test.describe("Other", () => {
	test("Shows an error when rates fail to load", async ({
		api,
		page,
		mockDebts,
		currencyGroupButtonByCode,
		errorMessage,
		consoleManager,
	}) => {
		const { debtPeer, debts } = await mockDebts();
		const mockErrorMessage = `Mock "currency.rates" error`;
		api.mockFirst("currency.rates", () => {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});
		consoleManager.ignore(mockErrorMessage);
		await page.navigate({
			to: "/debts/peer/$id/exchange/all",
			params: { id: debtPeer.id },
		});

		const fromDebt = debts.find((debt) => debt.sum !== 0n);
		assert.ok(fromDebt);
		await currencyGroupButtonByCode(fromDebt.currencyCode).click();
		await expect(errorMessage(mockErrorMessage)).toBeVisible();
	});
});
