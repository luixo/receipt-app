import "~utils/temporal-polyfill";
import { describe, expect, test } from "vitest";

import { formatCurrency } from "~app/utils/currency";
import {
	MAX_MINOR,
	exchangeMinor,
	lineTotal,
	majorText,
	parseMinor,
	receiptTotal,
	rescaleItems,
	rescaleMinor,
} from "~app/utils/money";
import { getParticipantSums } from "~app/utils/receipt-item";
import {
	CURRENCY_CODES,
	currencyDigits,
	isCurrencyCode,
} from "~utils/currency-data";
import { transformer } from "~utils/transformer";

describe("integer minor units", () => {
	test("ISO digits and decimal text are independent of display defaults", () => {
		expect(isCurrencyCode("XDR")).toBe(false);
		expect(isCurrencyCode("toString")).toBe(false);
		expect(() => currencyDigits("XXX")).toThrow('Unsupported currency "XXX".');
		expect(parseMinor("12", "JPY")).toBe(12n);
		expect(parseMinor("12.1", "JPY")).toBeUndefined();
		expect(parseMinor("-0.01", "HUF")).toBe(-1n);
		expect(parseMinor("1.234", "BHD")).toBe(1234n);
		expect(parseMinor("1.2345", "CLF")).toBe(12_345n);
		for (const value of ["", "12.345", "1e2", "92233720368547758.08"]) {
			expect(parseMinor(value, "USD")).toBeUndefined();
		}
		for (const code of CURRENCY_CODES) {
			for (const amount of [-MAX_MINOR, -1n, 0n, 1n, MAX_MINOR]) {
				expect(parseMinor(majorText(amount, code), code)).toBe(amount);
			}
		}
		expect(formatCurrency("en-US", "CLF", MAX_MINOR)).toContain(
			"922,337,203,685,477.5807",
		);
		expect(
			transformer.deserialize(transformer.serialize({ amount: -MAX_MINOR })),
		).toStrictEqual({ amount: -MAX_MINOR });
	});

	test("conversion rounds once in the destination units", () => {
		expect(exchangeMinor(12_345n, "JPY", "USD", 150)).toBe(8230n);
		expect(exchangeMinor(-100n, "USD", "BHD", 16)).toBe(-63n);
		expect(exchangeMinor(1n, "USD", "CLF", 0.000001)).toBe(100_000_000n);
	});

	test.each([
		[1200n, 12n, false],
		[1234n, 12n, true],
		[1250n, 13n, true],
		[-1250n, -13n, true],
		[1n, 0n, true],
	] as const)(
		"reports precision loss when rescaling %s cents to yen",
		(amount, value, loss) => {
			expect(rescaleMinor(amount, "USD", "JPY")).toStrictEqual({ value, loss });
		},
	);

	test("receipt edits reject precision loss and storage overflow independently", () => {
		expect(rescaleMinor(MAX_MINOR, "JPY", "CLF")).toStrictEqual({
			value: MAX_MINOR * 10_000n,
			loss: false,
		});
		expect(rescaleItems([{ price: MAX_MINOR }], "JPY", "CLF")).toBeUndefined();
		expect(rescaleItems([{ price: 1n }], "USD", "BHD")).toStrictEqual([
			{ price: 10n },
		]);
		expect(
			rescaleItems([{ price: 100n }, { price: 101n }], "USD", "JPY"),
		).toBeUndefined();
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
			{ id: "1", price: MAX_MINOR, quantity: 2, consumers, payers: [] },
			{ id: "2", price: 1n, quantity: 0.5, consumers, payers: consumers },
			{ id: "3", price: 1n, quantity: 0.5, consumers, payers: [] },
		];
		expect(lineTotal({ price: 100n, quantity: 1.005 })).toBe(101n);
		expect(receiptTotal(items)).toBe(2n * MAX_MINOR + 2n);
		const split = getParticipantSums("r", "a", items, participants, []);
		expect(split.reduce((sum, p) => sum + p.balance, 0n)).toBe(0n);
		expect(split.reduce((sum, p) => sum + p.debt.total, 0n)).toBe(
			receiptTotal(items),
		);
		expect(
			split.map((p) => p.debt.total).toSorted((a, b) => Number(a - b)),
		).toStrictEqual([
			6_148_914_691_236_517_205n,
			6_148_914_691_236_517_205n,
			6_148_914_691_236_517_206n,
		]);
	});
});
