import * as React from "react";

import { useRegionalFormats } from "~app/hooks/use-locale";
import type { TemporalMapping } from "~utils/temporal";

export const useFormat = () => {
	const { locale, timezone, hourCycle, calendar, numberingSystem } =
		useRegionalFormats();
	return React.useMemo<{
		[K in keyof TemporalMapping as `format${Capitalize<K>}`]: (
			date: TemporalMapping[K],
			options?: Intl.DateTimeFormatOptions,
		) => string;
	}>(
		() => ({
			formatPlainDate: (date, options) =>
				date.toLocaleString(locale, {
					dateStyle: "medium",
					calendar,
					numberingSystem,
					...options,
				}),
			formatPlainTime: (date, options) =>
				date.toLocaleString(locale, {
					timeStyle: "short",
					hourCycle,
					numberingSystem,
					...options,
				}),
			formatPlainDateTime: (date, options) =>
				date.toLocaleString(locale, {
					dateStyle: "medium",
					timeStyle: "short",
					calendar,
					hourCycle,
					numberingSystem,
					...options,
				}),
			// `ZonedDateTime` carries its own time zone, so convert instead
			formatZonedDateTime: (date, { timeZone, ...rest } = {}) =>
				date.withTimeZone(timeZone ?? timezone).toLocaleString(locale, {
					dateStyle: "medium",
					timeStyle: "short",
					calendar,
					hourCycle,
					numberingSystem,
					...rest,
				}),
		}),
		[timezone, locale, calendar, hourCycle, numberingSystem],
	);
};
