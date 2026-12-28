import { z } from "zod";

import { fallback, localeSchema } from "~app/utils/validation";

export const REGIONAL_FORMATS_STORE_NAME = "ssrContext:regionalFormats";

export const getRegionalFormats = () => {
	const { locale, timeZone } = new Intl.DateTimeFormat().resolvedOptions();
	return { locale, timezone: timeZone };
};

export const regionalFormatsSchema = z
	.object({
		locale: localeSchema.catch(() => getRegionalFormats().locale),
		timezone: z.string().catch(() => getRegionalFormats().timezone),
	})
	.or(fallback(getRegionalFormats));
