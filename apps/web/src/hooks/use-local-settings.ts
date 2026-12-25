import React from "react";

import { isDeepEqual } from "remeda";

import { useStoreValue } from "~app/utils/store-data";
import {
	REGIONAL_FORMATS_STORE_NAME,
	getRegionalFormats,
} from "~app/utils/store/regional-formats";

export const useStoreLocalSettings = () => {
	const [formats, setFormats] = useStoreValue(REGIONAL_FORMATS_STORE_NAME);
	const refresh = React.useEffectEvent((initial = false) => {
		const { locale, timeZone } = new Intl.DateTimeFormat().resolvedOptions();
		const next = getRegionalFormats(locale, timeZone);
		// Write even matching defaults on the first visit so SSR can reuse them.
		if (initial || !isDeepEqual(next, formats)) {
			void setFormats(next);
		}
	});
	React.useEffect(() => {
		refresh(true);
		const onChange = () => refresh();
		const onVisibilityChange = () => {
			if (!document.hidden) {
				refresh();
			}
		};
		window.addEventListener("languagechange", onChange);
		document.addEventListener("visibilitychange", onVisibilityChange);
		return () => {
			window.removeEventListener("languagechange", onChange);
			document.removeEventListener("visibilitychange", onVisibilityChange);
		};
	}, []);
};
