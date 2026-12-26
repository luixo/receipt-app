import "~utils/temporal-polyfill";
import { describe, expect, test } from "vitest";

import { exchangeMinor } from "~app/features/debts-exchange-all/exchange-minor";
import { MAX_BIGINT } from "~utils/bigint";
import { transformer } from "~utils/transformer";

describe("integer minor units", () => {
	test("preserves bigint through transport", () => {
		expect(
			transformer.deserialize(transformer.serialize({ amount: -MAX_BIGINT })),
		).toStrictEqual({ amount: -MAX_BIGINT });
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
});
