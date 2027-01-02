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

export const getNativeRegionalFormats = (
	locales: readonly Locale[],
	calendars: readonly Calendar[],
): RegionalFormats => {
	const runtime = new Intl.DateTimeFormat().resolvedOptions();
	const preferred = getPreferredLocale(locales);
	const calendar = calendars.find(
		({ timeZone }) => timezoneSchema.safeParse(timeZone).success,
	);
	const defaults = getRegionalFormats(preferred?.locale ?? runtime.locale);
	return {
		...defaults,
		decimalSeparator:
			preferred?.device.decimalSeparator ?? defaults.decimalSeparator,
		groupingSeparator:
			preferred?.device.digitGroupingSeparator ?? defaults.groupingSeparator,
		timezone: calendar?.timeZone ?? runtime.timeZone,
	};
};
