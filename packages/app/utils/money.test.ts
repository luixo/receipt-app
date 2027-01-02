import "~utils/temporal-polyfill";
import { faker } from "@faker-js/faker";
import { assert, describe, expect, expectTypeOf, test, vi } from "vitest";

import { exchangeAmount } from "~app/features/debts-exchange-all/utils";
import { formatCurrency } from "~app/utils/currency";
import { rescaleMinor } from "~app/utils/money";
import { getItemTotal, getParticipantSums } from "~app/utils/receipt-item";
import { MAX_BIGINT, debtAmountSchema } from "~app/utils/validation";
import type { Props as NumberInputProps } from "~components/number-input.base";
import { getNumberInputProps } from "~components/number-input.base";
import { bigIntToNumber, numberToBigInt } from "~utils/bigint";
import { CURRENCY_CODES, currencyDigits } from "~utils/currency-data";
import { transformer } from "~utils/transformer";

describe("NumberInput", () => {
	test("scales values, bounds and commits, distinguishing blank from zero", () => {
		const onValueChange = vi.fn<(value: bigint | null) => void>();
		const props = getNumberInputProps({
			valueType: "bigint",
			fractionDigits: 2,
			value: 1234n,
			minValue: -150n,
			maxValue: 5000n,
			onValueChange,
		});
		expect(props).toMatchObject({ value: 12.34, minValue: -1.5, maxValue: 50 });
		props.onValueChange?.(-0.29);
		props.onValueChange?.(Number.NaN);
		props.onValueChange?.(0);
		expect(onValueChange.mock.calls).toStrictEqual([[-29n], [null], [0n]]);
	});

	test("keeps blank fields controlled and defaults uncontrolled", () => {
		const props = { valueType: "bigint", fractionDigits: 3 } as const;
		expect(getNumberInputProps({ ...props, value: null }).value).toBeNaN();
		const input = getNumberInputProps({ ...props, defaultValue: 1234n });
		expect(input.value).toBeUndefined();
		expect(input.defaultValue).toBe(1.234);
	});

	test("does not commit a rounded display over the original amount", () => {
		const onValueChange = vi.fn<(value: bigint | null) => void>();
		const input = getNumberInputProps({
			valueType: "bigint",
			fractionDigits: 2,
			value: MAX_BIGINT,
			onValueChange,
		});
		input.onValueChange?.(bigIntToNumber(MAX_BIGINT, 2));
		expect(onValueChange).not.toHaveBeenCalled();
	});

	test("number fields keep their numeric callback and cannot mix modes", () => {
		const onValueChange = vi.fn<(value: number) => void>();
		const field = { fractionDigits: 5, value: 1.23456, onValueChange };
		expect(getNumberInputProps(field)).toBe(field);
		expectTypeOf({ ...field, value: 1n }).not.toExtend<NumberInputProps>();
		expectTypeOf({
			...field,
			valueType: "bigint" as const,
			value: 1n,
		}).not.toExtend<NumberInputProps>();
	});
});

describe("integer minor units", () => {
	test("same-precision currency changes preserve amounts", () => {
		const [from, to] = faker.helpers.arrayElements(
			CURRENCY_CODES.filter((code) => currencyDigits(code) === 2),
			2,
		);
		assert(from && to);
		expect(rescaleMinor(MAX_BIGINT, from, to)).toBe(MAX_BIGINT);
	});

	test("ISO precision does not depend on locale formatting defaults", () => {
		expect(["JPY", "HUF", "BHD", "CLF"].map(currencyDigits)).toStrictEqual([
			0, 2, 3, 4,
		]);
	});

	test("formats and converts directly into destination minor units", () => {
		expect(exchangeAmount(12_345n, "JPY", "USD", 150)).toBe(8230n);
		expect(exchangeAmount(-100n, "USD", "BHD", 16)).toBe(-63n);
		expect(exchangeAmount(1n, "USD", "CLF", 0.000001)).toBe(100_000_000n);
		expect(formatCurrency("en-US", "JPY", 1234n, { showCode: false })).toBe(
			"1,234",
		);
		expect(formatCurrency("de-DE", "BHD", -1234n, { showCode: false })).toBe(
			"-1,234",
		);
		expect(
			formatCurrency("en-US", "CLF", MAX_BIGINT, { showCode: false }),
		).toBe("922,337,203,685,477.5807");
	});

	test("rescaling rounds ties away from zero without enforcing storage limits", () => {
		expect(rescaleMinor(1250n, "USD", "JPY")).toBe(13n);
		expect(rescaleMinor(-1250n, "USD", "JPY")).toBe(-13n);
		expect(rescaleMinor(49n, "USD", "JPY")).toBe(0n);
		expect(rescaleMinor(MAX_BIGINT, "JPY", "CLF")).toBe(MAX_BIGINT * 10_000n);
	});

	test("number fields round-trip validated hundredths", () => {
		for (const amount of [-29n, 1n, 1234n, 2_000_000_000_000_000n]) {
			const value = bigIntToNumber(debtAmountSchema.parse(amount), 2);
			expect(numberToBigInt(value, 2)).toBe(amount);
		}
		expect(numberToBigInt(1e21, 2)).toBe(10n ** 23n);
	});

	test("preserves bigint through transport", () => {
		expect(
			transformer.deserialize(transformer.serialize({ amount: -12_345n })),
		).toStrictEqual({ amount: -12_345n });
	});

	test("displays exact hundredths with two decimals", () => {
		const code = faker.helpers.arrayElement(
			CURRENCY_CODES.filter((currency) => currencyDigits(currency) === 2),
		);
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
		const code = faker.helpers.arrayElement(CURRENCY_CODES);
		expect(exchangeAmount(12_345n, code, code, 150)).toBe(82n);
		expect(exchangeAmount(100n, code, code, 8)).toBe(13n);
		expect(exchangeAmount(-100n, code, code, 8)).toBe(-13n);
		expect(exchangeAmount(1n, code, code, 0.000001)).toBe(1_000_000n);
		expect(exchangeAmount(1n, code, code, 0)).toBe(0n);
		expect(exchangeAmount(1n, code, code, 0.0000001)).toBe(0n);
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
