import { entries, isPlainObject } from "remeda";
import { z } from "zod";

import { getValidLocale } from "~app/utils/locale";

export const REGIONAL_FORMATS_STORE_NAME = "ssrContext:regionalFormats";

const timezoneSchema = z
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
const unicodeTypeSchema = z
	.string()
	.max(32)
	.regex(/^[a-z0-9]{3,8}(?:-[a-z0-9]{3,8})*$/);
const separatorSchema = z.string().max(8);
const formats = z.object({
	locale: z.string().refine((value) => Boolean(getValidLocale(value))),
	regionCode: z
		.string()
		.regex(/^(?:[A-Z]{2}|\d{3})$/)
		.nullable(),
	timezone: timezoneSchema,
	numberingSystem: unicodeTypeSchema,
	decimalSeparator: separatorSchema.min(1),
	groupingSeparator: separatorSchema.nullable(),
	minusSign: separatorSchema.min(1),
});
export type RegionalFormats = z.infer<typeof formats>;

export const getRegionalFormats = (
	locale: string,
	timezone = "UTC",
): RegionalFormats => {
	const tag = new Intl.Locale(locale);
	const regionCode = tag.region ?? tag.maximize().region ?? null;
	const numbers = new Intl.NumberFormat(locale);
	const parts = numbers.formatToParts(-1_234_567.89);
	return {
		locale,
		regionCode,
		timezone,
		numberingSystem: numbers.resolvedOptions().numberingSystem,
		decimalSeparator:
			parts.find(({ type }) => type === "decimal")?.value ?? ".",
		groupingSeparator:
			parts.find(({ type }) => type === "group")?.value ?? null,
		minusSign: parts.find(({ type }) => type === "minusSign")?.value ?? "-",
	};
};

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
