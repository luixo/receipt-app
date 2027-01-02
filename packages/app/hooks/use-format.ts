import * as React from "react";

import { useRegionalFormats } from "~app/hooks/use-locale";
import type { TemporalMapping } from "~utils/temporal";

export const useFormat = () => {
	const formats = useRegionalFormats();
	return React.useMemo<{
		[K in keyof TemporalMapping as `format${Capitalize<K>}`]: (
			date: TemporalMapping[K],
			options?: Intl.DateTimeFormatOptions,
		) => string;
	}>(() => {
		const { locale, timezone } = formats;
		const dateOptions: Intl.DateTimeFormatOptions = {
			dateStyle: "medium",
			calendar: formats.calendar,
		};
		const timeOptions: Intl.DateTimeFormatOptions = {
			timeStyle: "short",
			hourCycle: formats.hourCycle,
		};
		return {
			formatPlainDate: (date, options) =>
				date.toLocaleString(locale, { ...dateOptions, ...options }),
			formatPlainTime: (date, options) =>
				date.toLocaleString(locale, { ...timeOptions, ...options }),
			formatPlainDateTime: (date, options) =>
				date.toLocaleString(locale, {
					...dateOptions,
					...timeOptions,
					...options,
				}),
			// `ZonedDateTime` carries its own time zone, so convert instead
			formatZonedDateTime: (date, { timeZone, ...rest } = {}) =>
				date.withTimeZone(timeZone ?? timezone).toLocaleString(locale, {
					...dateOptions,
					...timeOptions,
					...rest,
				}),
		};
	}, [formats]);
};
