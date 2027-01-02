import {
	getRegionalFormats,
	regionalFormatsSchema,
} from "~app/utils/store/regional-formats";
import { getNativeRegionalFormats } from "~mobile/utils/regional-formats";
import { expect, test } from "~tests/frontend/fixtures";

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
		measurementSystem: "metric",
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
			locale: "en-DE",
			timezone: "Europe/Berlin",
			firstWeekday: 1,
			hourCycle: "h23",
			calendar: "gregory",
		});
	});

	test("Convert the selected calendar's weekday to ISO numbering", () => {
		expect(
			getNativeRegionalFormats(
				[device],
				[invalidZone, { ...calendar, firstWeekday: 1 }],
			).firstWeekday,
		).toBe(7);
		expect(
			regionalFormatsSchema.parse({ locale: "en-GB", firstWeekday: 42 })
				.firstWeekday,
		).toBe(1);
	});

	test("Honor the device clock even without a timezone", () => {
		expect(
			getNativeRegionalFormats(
				[device],
				[{ ...calendar, timeZone: null, uses24hourClock: false }],
			).hourCycle,
		).toBe("h12");
		expect(getRegionalFormats("en-US-u-hc-h24").hourCycle).toBe("h24");
	});

	test("Use the locale calendar when Expo does not specify one", () => {
		expect(getRegionalFormats("en-US-u-ca-buddhist").calendar).toBe("buddhist");
		expect(
			getNativeRegionalFormats(
				[{ ...device, languageTag: "en-US-u-ca-buddhist" }],
				[calendar],
			).calendar,
		).toBe("buddhist");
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

test("Numeric date order follows the regional locale", () => {
	expect(getRegionalFormats("en-US").dateOrder).toBe("MDY");
	expect(getRegionalFormats("en-GB").dateOrder).toBe("DMY");
	expect(getRegionalFormats("ja-JP").dateOrder).toBe("YMD");
});

test("Date separators can differ even with the same date order", () => {
	expect(getRegionalFormats("en-GB").dateSeparator).toBe("/");
	expect(getRegionalFormats("ru-RU").dateSeparator).toBe(".");
});
