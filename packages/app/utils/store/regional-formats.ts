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
const dateOrderSchema = z.enum(["DMY", "MDY", "YMD", "YDM", "MYD", "DYM"]);
const unicodeTypeSchema = z
	.string()
	.max(32)
	.regex(/^[a-z0-9]{3,8}(?:-[a-z0-9]{3,8})*$/);
const formats = z.object({
	locale: z.string().refine((value) => Boolean(getValidLocale(value))),
	regionCode: z
		.string()
		.regex(/^(?:[A-Z]{2}|\d{3})$/)
		.nullable(),
	timezone: timezoneSchema,
	dateOrder: dateOrderSchema,
	dateSeparator: z.string().max(8),
	calendar: unicodeTypeSchema,
	hourCycle: z.enum(["h11", "h12", "h23", "h24"]),
	// ISO weekday numbering: Monday = 1, Sunday = 7.
	firstWeekday: z.int().min(1).max(7).nullable(),
	numberingSystem: unicodeTypeSchema,
});
export type RegionalFormats = z.infer<typeof formats>;

// Older browsers expose weekInfo as an accessor or leave it to the calendar widget.
const getFirstWeekday = (locale: {
	getWeekInfo?: () => Intl.WeekInfo;
	weekInfo?: Intl.WeekInfo;
}) => (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? null;

const dateFields: Record<string, string> = {
	day: "D",
	month: "M",
	year: "Y",
	relatedYear: "Y",
};

export const getRegionalFormats = (
	locale: string,
	timezone = "UTC",
): RegionalFormats => {
	const tag = new Intl.Locale(locale);
	const regionCode = tag.region ?? tag.maximize().region ?? null;
	const { calendar, hourCycle, hour12 } = new Intl.DateTimeFormat(locale, {
		hour: "numeric",
	}).resolvedOptions();
	const date = new Intl.DateTimeFormat(locale, {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(0);
	const order = date.map(({ type }) => dateFields[type]).join("");
	const numbers = new Intl.NumberFormat(locale);
	return {
		locale,
		regionCode,
		timezone,
		dateOrder: dateOrderSchema.catch("YMD").parse(order),
		dateSeparator: date.find(({ type }) => type === "literal")?.value ?? "",
		calendar,
		hourCycle: hourCycle ?? (hour12 ? "h12" : "h23"),
		firstWeekday: getFirstWeekday(tag),
		numberingSystem: numbers.resolvedOptions().numberingSystem,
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
