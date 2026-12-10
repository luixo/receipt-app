import { mapValues } from "remeda";

import type { StoreAdapter, StoreValues } from "~app/utils/store-data";

export const getStoreContext = (
	nowTimestamp: Temporal.ZonedDateTime,
	initialValues: StoreValues,
): StoreAdapter => ({
	getInitialItems: () =>
		mapValues(initialValues, (value) => JSON.stringify(value)),
	extra: { nowTimestamp },
	setItem: async (key, value) => {
		await window.cookieStore.set({
			expires: Temporal.Now.zonedDateTimeISO().add({ years: 1 })
				.epochMilliseconds,
			name: key,
			path: "/",
			sameSite: "strict",
			value: encodeURIComponent(
				typeof value === "string" ? value : JSON.stringify(value),
			),
		});
	},
	deleteItem: async (key) => {
		await window.cookieStore.delete({
			name: key,
			path: "/",
		});
	},
});
