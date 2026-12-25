import {
	REGIONAL_FORMATS_STORE_NAME,
	getRegionalFormats,
} from "~app/utils/store/regional-formats";
import { getNumberInputFormat } from "~components/number-input-format";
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
		decimalSeparator: ",",
		regionCode: "RU",
		timezone: "UTC",
	});
});

test("SSR keeps valid cookie fields and migrates legacy locale and timezone", () => {
	const values = getInitialStoreValues(
		{
			"ssrContext:locale": "en-GB",
			"ssrContext:timezone": "Europe/London",
			[REGIONAL_FORMATS_STORE_NAME]: JSON.stringify({
				locale: "invalid_tag",
				numberingSystem: "arab",
			}),
		},
		"ru-RU",
	);
	expect(values[REGIONAL_FORMATS_STORE_NAME]).toMatchObject({
		locale: "en-GB",
		timezone: "Europe/London",
		numberingSystem: "arab",
	});
});

test("Native input respects custom separators and accepts an alternate decimal", () => {
	const { format, parse } = getNumberInputFormat(
		{
			...getRegionalFormats("en-US"),
			decimalSeparator: ",",
			groupingSeparator: ".",
		},
		{ maximumFractionDigits: 3 },
	);
	expect(format(1234.56)).toBe("1.234,56");
	expect(parse("1.234,56")).toBe(1234.56);
	expect(parse("1.234")).toBe(1234);
	expect(parse("12.34")).toBe(12.34);
	expect(parse("1.2,34")).toBeNaN();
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
		decimalSeparator: ",",
		groupingSeparator: ".",
		regionCode: "DE",
		timezone: "Europe/Berlin",
	});
});
