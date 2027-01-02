import { useStoreValue } from "~app/utils/store-data";
import { REGIONAL_FORMATS_STORE_NAME } from "~app/utils/store/regional-formats";

export const useRegionalFormats = () => {
	const [formats] = useStoreValue(REGIONAL_FORMATS_STORE_NAME);
	return formats;
};

export const useLocale = () => useRegionalFormats().locale;
