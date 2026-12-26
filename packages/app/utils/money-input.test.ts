import { describe, expect, test } from "vitest";

import {
	createMoneyInputFormatter,
	parseMinor,
	toMoneyInput,
} from "~app/utils/money-input";
import { moneyInputSchema } from "~app/utils/validation";

describe("money input formatting", () => {
	test("parses exact hundredths and rejects invalid amounts", () => {
		expect(parseMinor("12")).toBe(1200n);
		expect(parseMinor("12.1")).toBe(1210n);
		expect(parseMinor("-0.01")).toBe(-1n);
		for (const value of ["", "12.345", "1e2"]) {
			expect(parseMinor(value)).toBeUndefined();
		}
		const max = 2n ** 63n - 1n;
		for (const amount of [-max, -1n, 0n, 1n, max, max + 1n]) {
			expect(parseMinor(toMoneyInput(amount))).toBe(amount);
		}
	});

	test("positive prices and signed transfers have separate validation", () => {
		const price = moneyInputSchema("price");
		expect(price.safeParse("0").success).toBe(false);
		expect(price.safeParse("-0.01").success).toBe(false);
		expect(price.parse("0.01")).toBe(1n);
		const transfer = moneyInputSchema("debtAmount", true);
		expect(transfer.parse("-0.01")).toBe(-1n);
		expect(transfer.parse("0")).toBe(0n);
	});

	test("keeps partial and invalid decimals editable without rounding", () => {
		const input = createMoneyInputFormatter("de-DE");
		expect(input.format("12.", true)).toBe("12,");
		expect(input.format("12.30", true)).toBe("12,30");
		expect(input.format("12.30", false)).toBe("12,3");
		expect(input.format("12.345", false)).toBe("12,345");
		expect(input.normalize("1.234,50")).toBe("1234.50");
		expect(input.normalize("1,5")).toBe("1.5");
	});

	test("accepts locale grouping and preserves malformed input for validation", () => {
		const us = createMoneyInputFormatter("en-US");
		expect(us.normalize("1,234.50")).toBe("1234.50");
		expect(us.normalize("1,23")).toBe("1,23");
		const india = createMoneyInputFormatter("en-IN");
		expect(india.normalize("1,23,456.78")).toBe("123456.78");
	});

	test("round-trips signed amounts above the safe integer limit", () => {
		const input = createMoneyInputFormatter("en-US", true);
		expect(input.format("0", false)).toBe("0");
		expect(input.format("1", false)).toBe("+1");
		const text = input.format("-92233720368547758.07", false);
		expect(text).toBe("-92,233,720,368,547,758.07");
		expect(input.normalize(text)).toBe("-92233720368547758.07");
	});
});
