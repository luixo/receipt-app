import { REGIONAL_FORMATS_STORE_NAME } from "~app/utils/store/regional-formats";
import { getNativeRegionalFormats } from "~mobile/utils/regional-formats";
import { expect, test } from "~tests/frontend/fixtures";
import { getInitialStoreValues } from "~web/utils/store";

test("SSR fills missing fields from the best acceptable locale", () => {
	const values = getInitialStoreValues(
		{ [REGIONAL_FORMATS_STORE_NAME]: "{bad json" },
		"invalid_tag, en-US;q=0.1, ru-RU;q=0.9, de-DE;q=0",
	);
	expect(values[REGIONAL_FORMATS_STORE_NAME]).toMatchObject({
		locale: "ru-RU",
		regionCode: "RU",
		timezone: "UTC",
		dateOrder: "DMY",
		dateSeparator: ".",
		firstWeekday: 1,
		hourCycle: "h23",
	});
});

test("SSR keeps valid cookie fields and migrates legacy locale and timezone", () => {
	const values = getInitialStoreValues(
		{
			"ssrContext:locale": "en-GB",
			"ssrContext:timezone": "Europe/London",
			[REGIONAL_FORMATS_STORE_NAME]: JSON.stringify({
				locale: "invalid_tag",
				hourCycle: "h12",
				firstWeekday: 42,
				numberingSystem: "arab",
			}),
		},
		"ru-RU",
	);
	expect(values[REGIONAL_FORMATS_STORE_NAME]).toMatchObject({
		locale: "en-GB",
		timezone: "Europe/London",
		dateOrder: "DMY",
		firstWeekday: 1,
		hourCycle: "h12",
		numberingSystem: "arab",
	});
});

test("Expo preferences take precedence over language defaults", () => {
	const device = {
		languageTag: "en-US",
		languageCode: "en",
		languageScriptCode: null,
		regionCode: "DE",
		languageRegionCode: "US",
		decimalSeparator: ",",
		digitGroupingSeparator: ".",
		currencyCode: "EUR",
		currencySymbol: "€",
		languageCurrencyCode: "USD",
		languageCurrencySymbol: "$",
		textDirection: "ltr",
		measurementSystem: "metric",
		temperatureUnit: "celsius",
	} as const;
	const calendar = {
		calendar: null,
		uses24hourClock: true,
		firstWeekday: 2,
		timeZone: "Europe/Berlin",
	} as const;
	expect(getNativeRegionalFormats(device, calendar)).toMatchObject({
		locale: "en-DE",
		regionCode: "DE",
		timezone: "Europe/Berlin",
		calendar: "gregory",
		firstWeekday: 1,
		hourCycle: "h23",
	});
	expect(
		getNativeRegionalFormats(device, { ...calendar, firstWeekday: 1 })
			.firstWeekday,
	).toBe(7);
});
