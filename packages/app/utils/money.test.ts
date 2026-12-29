import "~utils/temporal-polyfill";
import { describe, expect, test } from "vitest";

import { exchangeAmount } from "~app/features/debts-exchange-all/utils";
import { CURRENCY_RATE_DECIMALS } from "~app/utils/validation";
import { transformer } from "~utils/transformer";

describe("integer minor units", () => {
	test("preserves bigint through transport", () => {
		expect(
			transformer.deserialize(transformer.serialize({ amount: -12_345n })),
		).toStrictEqual({ amount: -12_345n });
	});

	test("conversion rounds once to the nearest hundredth, ties away from zero", () => {
		expect(exchangeAmount(12_345n, CURRENCY_RATE_DECIMALS, 150)).toBe(82n);
		expect(exchangeAmount(100n, CURRENCY_RATE_DECIMALS, 8)).toBe(13n);
		expect(exchangeAmount(-100n, CURRENCY_RATE_DECIMALS, 8)).toBe(-13n);
		expect(exchangeAmount(1n, CURRENCY_RATE_DECIMALS, 0.000001)).toBe(
			1_000_000n,
		);
		expect(exchangeAmount(1n, CURRENCY_RATE_DECIMALS, 0)).toBe(0n);
		expect(exchangeAmount(1n, CURRENCY_RATE_DECIMALS, 0.0000001)).toBe(0n);
	});
});
