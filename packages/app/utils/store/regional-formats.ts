import { z } from "zod";

import { getValidLocale } from "~app/utils/locale";
import { fallback } from "~app/utils/validation";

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
const localeSchema = z
	.string()
	.refine((value) => Boolean(getValidLocale(value)));

export const getRegionalFormats = () => {
	const { locale, timeZone } = new Intl.DateTimeFormat().resolvedOptions();
	return { locale, timezone: timeZone };
};

export const regionalFormatsSchema = z
	.object({
		locale: localeSchema.catch(() => getRegionalFormats().locale),
		timezone: timezoneSchema.catch(() => getRegionalFormats().timezone),
	})
	.or(fallback(getRegionalFormats));
