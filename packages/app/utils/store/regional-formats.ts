import { entries, isPlainObject } from "remeda";
import { z } from "zod";

import { getValidLocale } from "~app/utils/locale";

export const REGIONAL_FORMATS_STORE_NAME = "ssrContext:regionalFormats";

export const timezoneSchema = z
	.string()
	.max(64)
	.refine((timeZone) => {
		try {
			new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions();
			return true;
		} catch {
			return false;
		}
	});
const formats = z.object({
	currencyPosition: z.enum(["before", "after"]),
	regionCode: z
		.string()
		.regex(/^(?:[A-Z]{2}|\d{3})$/)
		.nullable(),
	measurementSystem: z.enum(["metric", "us", "uk"]),
	currencyCode: z
		.string()
		.regex(/^[A-Z]{3}$/)
		.nullable(),
	locale: z.string().refine((value) => Boolean(getValidLocale(value))),
	timezone: timezoneSchema,
});
export type RegionalFormats = z.infer<typeof formats>;

// Unicode CLDR supplemental measurementData defaults all other regions to metric.
const measurementSystems: Partial<
	Record<string, RegionalFormats["measurementSystem"]>
> = {
	GB: "uk",
	MM: "uk",
	US: "us",
	LR: "us",
};

const getRegionFormats = (locale: string) => {
	// Probe symbol placement without assuming the receipt's currency.
	const currency = new Intl.NumberFormat(locale, {
		style: "currency",
		currency: "USD",
	}).formatToParts(1);
	const currencyPosition: RegionalFormats["currencyPosition"] =
		currency.find(({ type }) => type === "currency" || type === "integer")
			?.type === "currency"
			? "before"
			: "after";
	const tag = new Intl.Locale(locale);
	const regionCode = tag.region ?? tag.maximize().region ?? null;
	return {
		currencyPosition,
		regionCode,
		measurementSystem: measurementSystems[regionCode ?? ""] ?? "metric",
		currencyCode: null,
	};
};

export const getRegionalFormats = (
	locale: string,
	timezone = "UTC",
): RegionalFormats => ({
	...getRegionFormats(locale),
	locale,
	timezone,
});

// Recover fields independently when a cookie is incomplete or from an older version.
export const regionalFormatsSchema = formats.catch(({ value: input }) => {
	const stored = isPlainObject(input) ? input : {};
	const locale = getValidLocale(stored.locale) ?? "en-US";
	const result = getRegionalFormats(locale);
	for (const [key, field] of entries(formats.shape)) {
		const value = field.safeParse(stored[key]);
		if (value.success) {
			Object.assign(result, { [key]: value.data });
		}
	}
	return result;
});
