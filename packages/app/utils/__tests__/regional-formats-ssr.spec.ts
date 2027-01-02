import { LANGUAGE_STORE_NAME } from "~app/utils/store/language";
import { REGIONAL_FORMATS_STORE_NAME } from "~app/utils/store/regional-formats";
import { expect, test } from "~tests/frontend/fixtures";
import { getInitialStoreValues } from "~web/utils/store";

test("SSR fills missing fields from the best acceptable locale", () => {
	const values = getInitialStoreValues(
		{ [REGIONAL_FORMATS_STORE_NAME]: "{bad json" },
		"invalid_tag, en-US;q=0.1, ru-RU;q=0.9, de-DE;q=0",
	);
	expect(values[REGIONAL_FORMATS_STORE_NAME]).toMatchObject({
		locale: "ru-RU",
		timezone: "UTC",
	});
});

test("SSR falls back to each legacy cookie independently", () => {
	const cookies = {
		"ssrContext:locale": "en-GB",
		"ssrContext:timezone": "Europe/London",
	};
	for (const [saved, expected] of [
		[
			{ locale: "invalid_tag", timezone: "Europe/Berlin" },
			{ locale: "en-GB", timezone: "Europe/Berlin" },
		],
		[
			{ locale: "en-US", timezone: "invalid" },
			{ locale: "en-US", timezone: "Europe/London" },
		],
	] as const) {
		const values = getInitialStoreValues(
			{ ...cookies, [REGIONAL_FORMATS_STORE_NAME]: JSON.stringify(saved) },
			"ru-RU",
		);
		expect(values[REGIONAL_FORMATS_STORE_NAME]).toMatchObject(expected);
	}
});

test("SSR uses the language default only without a usable locale", () => {
	const values = getInitialStoreValues(
		{ [LANGUAGE_STORE_NAME]: "ru" },
		"*, en;q=0",
	);
	expect(values[REGIONAL_FORMATS_STORE_NAME].locale).toBe("ru-RU");
});
