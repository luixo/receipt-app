import React from "react";
import { AppState } from "react-native";

import {
	getCalendars,
	getLocales,
	useCalendars,
	useLocales,
} from "expo-localization";
import { isDeepEqual } from "remeda";

import { useStoreValue } from "~app/utils/store-data";
import { REGIONAL_FORMATS_STORE_NAME } from "~app/utils/store/regional-formats";
import { getNativeRegionalFormats } from "~mobile/utils/regional-formats";

export const RegionalFormatsSync = () => {
	const [locale] = useLocales();
	const [calendar] = useCalendars();
	const [formats, setFormats] = useStoreValue(REGIONAL_FORMATS_STORE_NAME);
	const refresh = React.useEffectEvent((next: typeof formats) => {
		if (!isDeepEqual(next, formats)) {
			void setFormats(next);
		}
	});
	React.useEffect(() => {
		refresh(getNativeRegionalFormats(locale, calendar));
	}, [locale, calendar]);
	React.useEffect(() => {
		const subscription = AppState.addEventListener("change", (state) => {
			if (state === "active") {
				refresh(getNativeRegionalFormats(getLocales()[0], getCalendars()[0]));
			}
		});
		return () => subscription.remove();
	}, []);
	return null;
};
