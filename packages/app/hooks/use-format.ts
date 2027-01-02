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
		const dateOptions: Intl.DateTimeFormatOptions = { dateStyle: "medium" };
		const timeOptions: Intl.DateTimeFormatOptions = { timeStyle: "short" };
		return {
			formatPlainDate: (date, options) =>
				date.toLocaleString(locale, {
					...dateOptions,
					numberingSystem: formats.numberingSystem,
					...options,
				}),
			formatPlainTime: (date, options) =>
				date.toLocaleString(locale, {
					...timeOptions,
					numberingSystem: formats.numberingSystem,
					...options,
				}),
			formatPlainDateTime: (date, options) =>
				date.toLocaleString(locale, {
					...dateOptions,
					...timeOptions,
					numberingSystem: formats.numberingSystem,
					...options,
				}),
			// `ZonedDateTime` carries its own time zone, so convert instead
			formatZonedDateTime: (date, { timeZone, ...rest } = {}) =>
				date.withTimeZone(timeZone ?? timezone).toLocaleString(locale, {
					...dateOptions,
					...timeOptions,
					numberingSystem: formats.numberingSystem,
					...rest,
				}),
		};
	}, [formats]);
};
