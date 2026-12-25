import type { Calendar, Locale } from "expo-localization";

import { getValidLocale } from "~app/utils/locale";
import { getRegionalFormats } from "~app/utils/store/regional-formats";
import type { RegionalFormats } from "~app/utils/store/regional-formats";

export const getNativeRegionalFormats = (
	device: Locale,
	calendar: Calendar,
): RegionalFormats => {
	const runtime = new Intl.DateTimeFormat().resolvedOptions();
	const language = getValidLocale(device.languageTag) ?? runtime.locale;
	const locale =
		device.regionCode && /^(?:[A-Z]{2}|\d{3})$/.test(device.regionCode)
			? new Intl.Locale(language, { region: device.regionCode }).toString()
			: language;
	const defaults = getRegionalFormats(locale);
	const { firstWeekday, uses24hourClock } = calendar;
	return {
		...defaults,
		regionCode: device.regionCode ?? defaults.regionCode,
		timezone: calendar.timeZone ?? runtime.timeZone,
		calendar: calendar.calendar ?? defaults.calendar,
		hourCycle:
			uses24hourClock === null
				? defaults.hourCycle
				: uses24hourClock
					? "h23"
					: "h12",
		// Expo uses Sunday = 1, unlike Intl.Locale.
		firstWeekday:
			firstWeekday === null
				? defaults.firstWeekday
				: ((firstWeekday + 5) % 7) + 1,
	};
};
