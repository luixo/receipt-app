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
	locale: z.string().refine((value) => Boolean(getValidLocale(value))),
	timezone: timezoneSchema,
});
export type RegionalFormats = z.infer<typeof formats>;

export const getRegionalFormats = (
	locale: string,
	timezone = "UTC",
): RegionalFormats => ({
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
