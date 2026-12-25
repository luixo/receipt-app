import * as React from "react";

import { useRegionalFormats } from "~app/hooks/use-locale";
import type { TemporalMapping } from "~utils/temporal";

export const useFormat = () => {
	const { locale, timezone } = useRegionalFormats();
	return React.useMemo<{
		[K in keyof TemporalMapping as `format${Capitalize<K>}`]: (
			date: TemporalMapping[K],
			options?: Intl.DateTimeFormatOptions,
		) => string;
	}>(
		() => ({
			formatPlainDate: (date, options) =>
				date.toLocaleString(locale, { dateStyle: "medium", ...options }),
			formatPlainTime: (date, options) =>
				date.toLocaleString(locale, { timeStyle: "short", ...options }),
			formatPlainDateTime: (date, options) =>
				date.toLocaleString(locale, {
					dateStyle: "medium",
					timeStyle: "short",
					...options,
				}),
			// `ZonedDateTime` carries its own time zone, so convert instead
			formatZonedDateTime: (date, { timeZone, ...rest } = {}) =>
				date.withTimeZone(timeZone ?? timezone).toLocaleString(locale, {
					dateStyle: "medium",
					timeStyle: "short",
					...rest,
				}),
		}),
		[timezone, locale],
	);
};
