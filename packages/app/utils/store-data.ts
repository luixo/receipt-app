import type { StoreContextType, StoreOutputs } from "@oxiul/storage";
import { createStore } from "@oxiul/storage";

import {
	SELECTED_COLOR_MODE_STORE_NAME,
	SYSTEM_COLOR_MODE_STORE_NAME,
	SystemColorModeSchema,
	selectedColorModeSchema,
} from "~app/utils/store/color-modes";
import { LANGUAGE_STORE_NAME, languageSchema } from "~app/utils/store/language";
import { LIMIT_STORE_NAME, limitSchema } from "~app/utils/store/limit";
import {
	PRETEND_USER_STORE_NAME,
	pretendUserSchema,
} from "~app/utils/store/pretend-user";
import {
	REGIONAL_FORMATS_STORE_NAME,
	getRegionalFormats,
	regionalFormatsSchema,
} from "~app/utils/store/regional-formats";
import { SETTINGS_STORE_NAME, settingsSchema } from "~app/utils/store/settings";

const schemas = {
	// Syncing regional formats on SSR and CSR
	[REGIONAL_FORMATS_STORE_NAME]: regionalFormatsSchema,
	// User-chosen language
	[LANGUAGE_STORE_NAME]: languageSchema,
	// Local settings for a user
	[SETTINGS_STORE_NAME]: settingsSchema,
	// Last color schema used in this client
	[SYSTEM_COLOR_MODE_STORE_NAME]: SystemColorModeSchema,
	// Selected color schema used in this client (if any)
	[SELECTED_COLOR_MODE_STORE_NAME]: selectedColorModeSchema,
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
	[REGIONAL_FORMATS_STORE_NAME]: getRegionalFormats,
};
