import { describe, expect } from "vitest";

import { AUTH_COOKIE } from "~app/utils/auth";
import { test } from "~tests/backend/utils/test";

import { resetCookie } from "./cookies";

describe("Cookie reset", () => {
	test("expires the secure authentication cookie at the root path", () => {
		expect(resetCookie(AUTH_COOKIE)).toBe(
			"authToken=; Path=/; Expires=Wed, 01 Jan 2020 00:00:00 GMT; HttpOnly; Secure; SameSite=Strict",
		);
	});
});
