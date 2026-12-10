import { describe, expect } from "vitest";

import { test } from "~tests/backend/utils/test";

import { decodeCookie } from "./cookies";

describe("Cookie decoding", () => {
	test("decodes an encoded cookie value", () => {
		const value = JSON.stringify({ email: "reader@example.com" });
		expect(decodeCookie(encodeURIComponent(value))).toBe(value);
	});

	test("preserves a value with malformed percent escapes", () => {
		expect(decodeCookie("100%")).toBe("100%");
	});
});
