import { getCalendars, getLocales } from "expo-localization";
import { createMMKV } from "react-native-mmkv";
import { fromEntries } from "remeda";

import type { StoreAdapter } from "~app/utils/store-data";
import { REGIONAL_FORMATS_STORE_NAME } from "~app/utils/store/regional-formats";
import { getNativeRegionalFormats } from "~mobile/utils/regional-formats";

const storage = createMMKV({ id: "cookie-jar" });

export const storeContext: StoreAdapter = {
	getInitialItems: () => ({
		...fromEntries(
			storage.getAllKeys().map((key) => [key, storage.getString(key)]),
		),
		[REGIONAL_FORMATS_STORE_NAME]: JSON.stringify(
			getNativeRegionalFormats(getLocales()[0], getCalendars()[0]),
		),
	}),
	extra: { nowTimestamp: Temporal.Now.zonedDateTimeISO() },
	setItem: (key, value) => {
		storage.set(key, JSON.stringify(value));
	},
	deleteItem: (key) => {
		storage.remove(key);
	},
};
