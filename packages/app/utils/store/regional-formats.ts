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

const dateOrderSchema = z.enum(["DMY", "MDY", "YMD", "YDM", "MYD", "DYM"]);
const dateFields: Record<string, string> = {
	day: "D",
	month: "M",
	year: "Y",
	relatedYear: "Y",
};

const getDateFormats = (locale: string) => {
	const parts = new Intl.DateTimeFormat(locale, {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(0);
	const order = parts.map(({ type }) => dateFields[type]).join("");
	return {
		dateOrder: dateOrderSchema.catch("YMD").parse(order),
		dateSeparator: parts.find(({ type }) => type === "literal")?.value ?? "",
	};
};

const getTimeFormats = (locale: string) => {
	const { calendar, hourCycle, hour12 } = new Intl.DateTimeFormat(locale, {
		hour: "numeric",
	}).resolvedOptions();
	return {
		hourCycle: hourCycle ?? (hour12 ? "h12" : "h23"),
		calendar,
	};
};

// Older browsers expose weekInfo as an accessor or leave it to the calendar widget.
const getFirstWeekday = (locale: {
	getWeekInfo?: () => Intl.WeekInfo;
	weekInfo?: Intl.WeekInfo;
}) => (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? null;

const formats = z.object({
	locale: z.string().refine((value) => Boolean(getValidLocale(value))),
	timezone: timezoneSchema,
	// ISO weekday numbering: Monday = 1, Sunday = 7.
	firstWeekday: z.int().min(1).max(7).nullable(),
	hourCycle: z.enum(["h11", "h12", "h23", "h24"]),
	calendar: z
		.string()
		.max(32)
		.regex(/^[a-z0-9]{3,8}(?:-[a-z0-9]{3,8})*$/),
	dateOrder: dateOrderSchema,
	dateSeparator: z.string().max(8),
});
export type RegionalFormats = z.infer<typeof formats>;

export const getRegionalFormats = (
	locale: string,
	timezone = "UTC",
): RegionalFormats => ({
	locale,
	timezone,
	firstWeekday: getFirstWeekday(new Intl.Locale(locale)),
	...getTimeFormats(locale),
	...getDateFormats(locale),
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
