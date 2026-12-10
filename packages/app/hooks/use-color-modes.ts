import { useStoreValue } from "~app/utils/store-data";
import {
	SELECTED_COLOR_MODE_STORE_NAME,
	SYSTEM_COLOR_MODE_STORE_NAME,
} from "~app/utils/store/color-modes";

export const useColorModes = () => ({
	selected: useStoreValue(SELECTED_COLOR_MODE_STORE_NAME),
	system: useStoreValue(SYSTEM_COLOR_MODE_STORE_NAME),
});
