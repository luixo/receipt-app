import { describe, expect, test } from "vitest";

import { createMoneyInputFormatter } from "~app/utils/money-input";

describe("money input formatting", () => {
	test("keeps partial and invalid decimals editable without rounding", () => {
		const input = createMoneyInputFormatter("de-DE", "USD");
		expect(input.format("12.", true)).toBe("12,");
		expect(input.format("12.30", true)).toBe("12,30");
		expect(input.format("12.30", false)).toBe("12,3");
		expect(input.format("12.345", false)).toBe("12,345");
		expect(input.normalize("1.234,50")).toBe("1234.50");
		expect(createMoneyInputFormatter("de-DE", "JPY").normalize("1,5")).toBe(
			"1.5",
		);
	});

	test("accepts locale grouping and preserves malformed input for validation", () => {
		const us = createMoneyInputFormatter("en-US", "USD");
		expect(us.normalize("1,234.50")).toBe("1234.50");
		expect(us.normalize("1,23")).toBe("1,23");
		const india = createMoneyInputFormatter("en-IN", "INR");
		expect(india.normalize("1,23,456.78")).toBe("123456.78");
	});

	test("round-trips signed amounts above the safe integer limit", () => {
		const input = createMoneyInputFormatter("en-US", "CLF", true);
		expect(input.format("0", false)).toBe("0");
		expect(input.format("1", false)).toBe("+1");
		const text = input.format("-922337203685477.5807", false);
		expect(text).toBe("-922,337,203,685,477.5807");
		expect(input.normalize(text)).toBe("-922337203685477.5807");
	});
});
