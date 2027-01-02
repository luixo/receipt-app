import {
	getRegionalFormats,
	regionalFormatsSchema,
} from "~app/utils/store/regional-formats";
import { getNativeRegionalFormats } from "~mobile/utils/regional-formats";
import { expect, test } from "~tests/frontend/fixtures";

test("Currency placement follows the regional convention", () => {
	expect(getRegionalFormats("en-US").currencyPosition).toBe("before");
	expect(getRegionalFormats("ru-RU").currencyPosition).toBe("after");
});

test("The region comes from an explicit tag or the language's likely region", () => {
	expect(getRegionalFormats("en-GB").regionCode).toBe("GB");
	expect(getRegionalFormats("ru").regionCode).toBe("RU");
	expect(getRegionalFormats("es-419").regionCode).toBe("419");
});

test("Measurement systems default to metric outside CLDR exceptions", () => {
	expect(getRegionalFormats("en-GB").measurementSystem).toBe("uk");
	expect(getRegionalFormats("en-US").measurementSystem).toBe("us");
	expect(getRegionalFormats("ru-RU").measurementSystem).toBe("metric");
});

test("A locale alone does not imply a currency", () => {
	expect(getRegionalFormats("en-US").currencyCode).toBeNull();
});

test("Stored preferences recover independently when a field is invalid", () => {
	expect(
		regionalFormatsSchema.parse({ locale: "ru-RU", timezone: "invalid" }),
	).toEqual(getRegionalFormats("ru-RU", "UTC"));
	expect(
		regionalFormatsSchema.parse({
			locale: "invalid_tag",
			timezone: "Europe/London",
		}),
	).toEqual(getRegionalFormats("en-US", "Europe/London"));
});

test.describe("Expo preferences", () => {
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
		measurementSystem: "us",
		temperatureUnit: "celsius",
	} as const;
	const calendar = {
		calendar: null,
		uses24hourClock: true,
		firstWeekday: 2,
		timeZone: "Europe/Berlin",
	} as const;
	const unsupported = { ...device, languageTag: "zz-ZZ", regionCode: "GB" };
	const invalidZone = { ...calendar, timeZone: "Not/AZone" };

	test("The device region overrides the language region", () => {
		expect(getNativeRegionalFormats([device], [calendar])).toMatchObject({
			regionCode: "DE",
			measurementSystem: "us",
			currencyCode: "EUR",
			locale: "en-DE",
			timezone: "Europe/Berlin",
		});
	});

	test("Choose the first usable locale and timezone independently", () => {
		expect(
			getNativeRegionalFormats(
				[
					{ ...device, languageTag: "bad_tag" },
					unsupported,
					device,
					{ ...device, regionCode: "FR" },
				],
				[invalidZone, calendar, { ...calendar, timeZone: "Asia/Tokyo" }],
			),
		).toMatchObject({ locale: "en-DE", timezone: "Europe/Berlin" });
	});

	test("Only missing preferences fall back to the runtime", () => {
		const { locale, timeZone } = new Intl.DateTimeFormat().resolvedOptions();
		expect(getNativeRegionalFormats([unsupported], [calendar])).toMatchObject({
			currencyCode: null,
			locale,
			timezone: "Europe/Berlin",
		});
		expect(getNativeRegionalFormats([device], [invalidZone])).toMatchObject({
			locale: "en-DE",
			timezone: timeZone,
		});
		expect(getNativeRegionalFormats([], [])).toMatchObject({
			locale,
			timezone: timeZone,
		});
	});
});
