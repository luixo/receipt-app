import { useSsrValue } from "~app/hooks/use-ssr-value";
import { REGIONAL_FORMATS_STORE_NAME } from "~app/utils/store/regional-formats";

export const useLocale = () => {
	const [{ locale }] = useSsrValue(REGIONAL_FORMATS_STORE_NAME);
	return locale;
};
