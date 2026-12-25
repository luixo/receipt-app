import type { StoreContextType, StoreOutputs } from "@oxiul/storage";
import { createStore } from "@oxiul/storage";

import {
	SELECTED_COLOR_MODE_STORE_NAME,
	SYSTEM_COLOR_MODE_STORE_NAME,
	SystemColorModeSchema,
	THEME_STORE_NAME,
	selectedColorModeSchema,
	themeSchema,
} from "~app/utils/store/color-modes";
import { LANGUAGE_STORE_NAME, languageSchema } from "~app/utils/store/language";
import { LIMIT_STORE_NAME, limitSchema } from "~app/utils/store/limit";
import {
	LOCALE_STORE_NAME,
	getLocale,
	localeSchema,
} from "~app/utils/store/locale";
import {
	PRETEND_USER_STORE_NAME,
	pretendUserSchema,
} from "~app/utils/store/pretend-user";
import { SETTINGS_STORE_NAME, settingsSchema } from "~app/utils/store/settings";
import {
	TIMEZONE_STORE_NAME,
	getTimezone,
	timezoneSchema,
} from "~app/utils/store/timezone";

const schemas = {
	// Syncing timezone on SSR and CSR
	[TIMEZONE_STORE_NAME]: timezoneSchema,
	// Syncing locale on SSR and CSR
	[LOCALE_STORE_NAME]: localeSchema,
	// User-chosen language
	[LANGUAGE_STORE_NAME]: languageSchema,
	// Local settings for a user
	[SETTINGS_STORE_NAME]: settingsSchema,
	// Last color schema used in this client
	[SYSTEM_COLOR_MODE_STORE_NAME]: SystemColorModeSchema,
	// Selected color schema used in this client (if any)
	[SELECTED_COLOR_MODE_STORE_NAME]: selectedColorModeSchema,
	[THEME_STORE_NAME]: themeSchema,
	// Pretend user
	[PRETEND_USER_STORE_NAME]: pretendUserSchema,
	// Default limit in paged components
	[LIMIT_STORE_NAME]: limitSchema,
};

type StoreExtra = {
	// Use the same reference time for relative dates during SSR and hydration.
	nowTimestamp: Temporal.ZonedDateTime;
};

export type StoreValues = StoreOutputs<typeof schemas>;
export type StoreAdapter = StoreContextType<StoreValues, StoreExtra>;

export const {
	StoreDataContext,
	StoredDataProvider,
	getStoreValuesFromInitialValues,
	useStoreValue,
} = createStore(schemas, { nowTimestamp: Temporal.Now.zonedDateTimeISO() });

export const defaultGetters: Partial<{
	[K in keyof StoreValues]: () => StoreValues[K];
}> = {
	[TIMEZONE_STORE_NAME]: getTimezone,
	[LOCALE_STORE_NAME]: getLocale,
};
