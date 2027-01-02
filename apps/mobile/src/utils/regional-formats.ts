import type { Calendar, Locale } from "expo-localization";

import { getValidLocale } from "~app/utils/locale";
import {
	getRegionalFormats,
	timezoneSchema,
} from "~app/utils/store/regional-formats";
import type { RegionalFormats } from "~app/utils/store/regional-formats";

const getPreferredLocale = (locales: readonly Locale[]) => {
	for (const device of locales) {
		const language = getValidLocale(device.languageTag);
		if (!language) {
			continue;
		}
		const region = device.regionCode;
		const locale =
			region && /^(?:[A-Z]{2}|\d{3})$/.test(region)
				? new Intl.Locale(language, { region }).toString()
				: language;
		return { device, locale };
	}
};

const getPreferredCalendar = (calendars: readonly Calendar[]) => {
	let fallback: Calendar | undefined = undefined;
	for (const entry of calendars) {
		const { calendar, timeZone } = entry;
		if (
			calendar !== null &&
			typeof Intl.supportedValuesOf === "function" &&
			!Intl.supportedValuesOf("calendar").includes(calendar)
		) {
			continue;
		}
		if (timezoneSchema.safeParse(timeZone).success) {
			return entry;
		}
		// Keep clock and weekday preferences when Expo has no usable timezone.
		fallback ??= entry;
	}
	return fallback && { ...fallback, timeZone: null };
};

export const getNativeRegionalFormats = (
	locales: readonly Locale[],
	calendars: readonly Calendar[],
): RegionalFormats => {
	const runtime = new Intl.DateTimeFormat().resolvedOptions();
	const preferred = getPreferredLocale(locales);
	const calendar = getPreferredCalendar(calendars);
	const defaults = getRegionalFormats(preferred?.locale ?? runtime.locale);
	return {
		...defaults,
		timezone: calendar?.timeZone ?? runtime.timeZone,
		// Expo uses Sunday = 1, unlike Intl.Locale.
		firstWeekday:
			typeof calendar?.firstWeekday === "number"
				? ((calendar.firstWeekday + 5) % 7) + 1
				: defaults.firstWeekday,
		hourCycle:
			typeof calendar?.uses24hourClock === "boolean"
				? calendar.uses24hourClock
					? "h23"
					: "h12"
				: defaults.hourCycle,
		calendar: calendar?.calendar ?? defaults.calendar,
	};
};
