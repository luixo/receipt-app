import { useMountEffect } from "~app/hooks/use-mount-effect";
import { useStoreValue } from "~app/utils/store-data";
import { LOCALE_STORE_NAME, getLocale } from "~app/utils/store/locale";
import { TIMEZONE_STORE_NAME, getTimezone } from "~app/utils/store/timezone";

const useSetLocalSetting = (
	key: typeof LOCALE_STORE_NAME | typeof TIMEZONE_STORE_NAME,
	getValue: () => string,
) => {
	const [, setValue] = useStoreValue(key);
	useMountEffect(() => {
		void setValue(getValue());
	});
};

// Store values that are set to make next render mimic user environment in case of SSR
// (with user tz offset and locale)
export const useStoreLocalSettings = () => {
	useSetLocalSetting(LOCALE_STORE_NAME, getLocale);
	useSetLocalSetting(TIMEZONE_STORE_NAME, getTimezone);
};
