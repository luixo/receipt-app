import { describe, expect } from "vitest";

import { test } from "~tests/backend/utils/test";

import { toMajor, toMinor } from "./money";

describe("Decimal money API", () => {
	test("preserves the input decimal representation when storing hundredths", () => {
		for (const [amount, minor] of [
			[-0.01, -1n],
			[0.29, 29n],
			[12, 1200n],
			[900_719_925_474_099.1, 90_071_992_547_409_910n],
		] as const) {
			expect(toMinor(amount)).toBe(minor);
			expect(toMajor(minor)).toBe(amount);
		}
	});

	test("rejects extra digits even when multipleOf accepts them", () => {
		expect(() => toMinor(1_234_567_890_123.451)).toThrow(
			"Money must have at most two decimal places.",
		);
	});
});
