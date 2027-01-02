import {
	getRegionalFormats,
	regionalFormatsSchema,
} from "~app/utils/store/regional-formats";
import { getNumberInputFormat } from "~components/number-input-format";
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

test("The numbering system respects locale extensions and a valid stored preference", () => {
	expect(getRegionalFormats("en-US-u-nu-arab").numberingSystem).toBe("arab");
	expect(
		regionalFormatsSchema.parse({ locale: "en-US", numberingSystem: "arab" })
			.numberingSystem,
	).toBe("arab");
	expect(
		regionalFormatsSchema.parse({ locale: "en-US", numberingSystem: "bad_tag" })
			.numberingSystem,
	).toBe("latn");
});

test("The minus sign can differ from the ASCII hyphen", () => {
	expect(getRegionalFormats("sv-SE").minusSign).toBe("−");
	expect(getRegionalFormats("en-US").minusSign).toBe("-");
});

test("The decimal separator follows the number format", () => {
	expect(getRegionalFormats("ru-RU").decimalSeparator).toBe(",");
	expect(getRegionalFormats("en-US").decimalSeparator).toBe(".");
});

test("Grouping separators preserve non-breaking spaces", () => {
	expect(getRegionalFormats("ru-RU").groupingSeparator).toBe("\u00A0");
	expect(getRegionalFormats("en-US").groupingSeparator).toBe(",");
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
	expect(parse("")).toBeNaN();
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
			decimalSeparator: ",",
			groupingSeparator: ".",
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
