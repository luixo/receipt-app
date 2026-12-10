import { createMMKV } from "react-native-mmkv";
import { fromEntries } from "remeda";

import type { StoreAdapter } from "~app/utils/store-data";

const storage = createMMKV({ id: "cookie-jar" });

export const storeContext: StoreAdapter = {
	getInitialItems: () =>
		fromEntries(
			storage.getAllKeys().map((key) => [key, storage.getString(key)]),
		),
	extra: { nowTimestamp: Temporal.Now.zonedDateTimeISO() },
	setItem: (key, value) => {
		storage.set(key, JSON.stringify(value));
	},
	deleteItem: (key) => {
		storage.remove(key);
	},
};
