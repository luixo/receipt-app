import "~utils/temporal-polyfill";
import { faker } from "@faker-js/faker";
import { describe, expect, test } from "vitest";

import { exchangeMinor } from "~app/features/debts-exchange-all/exchange-minor";
import {
	MONEY_DECIMALS,
	formatCurrency,
	toNumberInput,
} from "~app/utils/currency";
import { getItemTotal, getParticipantSums } from "~app/utils/receipt-item";
import { debtAmountInputSchema, priceInputSchema } from "~app/utils/validation";
import { setSeed } from "~tests/utils/faker";
import { MAX_BIGINT, numberToBigInt } from "~utils/bigint";
import { CURRENCY_CODES } from "~utils/currency-data";
import { transformer } from "~utils/transformer";

describe("integer minor units", () => {
	test("number fields round-trip validated hundredths and reject unsafe amounts", () => {
		for (const amount of [
			-999_999_999_999_999n,
			-29n,
			1n,
			1234n,
			999_999_999_999_999n,
		]) {
			const value = debtAmountInputSchema.parse(toNumberInput(amount));
			expect(numberToBigInt(value, MONEY_DECIMALS)).toBe(amount);
		}
		expect(toNumberInput(MAX_BIGINT)).toBeUndefined();
		expect(toNumberInput(-1_000_000_000_000_000n)).toBeUndefined();
		expect(priceInputSchema.safeParse(10 ** 13).success).toBe(false);
		expect(debtAmountInputSchema.safeParse(-(10 ** 13)).success).toBe(false);
		expect(priceInputSchema.safeParse(1.234).success).toBe(false);
	});

	test("preserves bigint through transport", () => {
		expect(
			transformer.deserialize(transformer.serialize({ amount: -MAX_BIGINT })),
		).toStrictEqual({ amount: -MAX_BIGINT });
	});

	test("displays exact hundredths with two decimals", ({ task }) => {
		setSeed(faker, task.name);
		const code = faker.helpers.arrayElement(CURRENCY_CODES);
		expect(formatCurrency("en-US", code, MAX_BIGINT)).toContain(
			"92,233,720,368,547,758.07",
		);
		expect(formatCurrency("en-US", code, 1200n)).toContain("12.00");
		expect(
			formatCurrency("en-US", code, -MAX_BIGINT, { showCode: false }),
		).toBe("-92,233,720,368,547,758.07");
		expect(formatCurrency("de-DE", code, -1n, { showCode: false })).toBe(
			"-0,01",
		);
	});

	test("conversion rounds once to the nearest hundredth, ties away from zero", () => {
		expect(exchangeMinor(12_345n, 150)).toBe(82n);
		expect(exchangeMinor(100n, 8)).toBe(13n);
		expect(exchangeMinor(-100n, 8)).toBe(-13n);
		expect(exchangeMinor(1n, 0.000001)).toBe(1_000_000n);
		expect(exchangeMinor(MAX_BIGINT, 1)).toBe(MAX_BIGINT);
		expect(exchangeMinor(1n, 0)).toBe(0n);
		expect(exchangeMinor(1n, 0.0000001)).toBe(0n);
	});

	test("fractional lines and split remainders preserve the receipt total above 2^53", () => {
		const createdAt = Temporal.Now.zonedDateTimeISO();
		const participants = ["a", "b", "c"].map((peerId) => ({
			peerId,
			createdAt,
		}));
		const consumers = participants.map(({ peerId }) => ({
			peerId,
			part: 0.00001,
		}));
		const items = [
			{ id: "1", price: MAX_BIGINT, quantity: 2, consumers, payers: [] },
			{ id: "2", price: 1n, quantity: 0.5, consumers, payers: consumers },
			{ id: "3", price: 1n, quantity: 0.5, consumers, payers: [] },
		];
		expect(getItemTotal({ price: 100n, quantity: 1.005 })).toBe(101n);
		const total = items.reduce((sum, item) => sum + getItemTotal(item), 0n);
		expect(total).toBe(2n * MAX_BIGINT + 2n);
		const split = getParticipantSums("r", "a", items, participants, []);
		expect(split.reduce((sum, p) => sum + p.balance, 0n)).toBe(0n);
		expect(split.reduce((sum, p) => sum + p.debt.total, 0n)).toBe(total);
		expect(
			split.map((p) => p.debt.total).toSorted((a, b) => Number(a - b)),
		).toStrictEqual([
			6_148_914_691_236_517_205n,
			6_148_914_691_236_517_205n,
			6_148_914_691_236_517_206n,
		]);
	});
});
