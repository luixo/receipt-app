import { useStoreValue } from "~app/utils/store-data";
import { SETTINGS_STORE_NAME } from "~app/utils/store/settings";

export const useSettings = () => useStoreValue(SETTINGS_STORE_NAME);
