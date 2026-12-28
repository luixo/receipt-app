import { useMountEffect } from "~app/hooks/use-mount-effect";
import { useStoreValue } from "~app/utils/store-data";
import {
	REGIONAL_FORMATS_STORE_NAME,
	getRegionalFormats,
} from "~app/utils/store/regional-formats";

export const useStoreLocalSettings = () => {
	const [, setFormats] = useStoreValue(REGIONAL_FORMATS_STORE_NAME);
	useMountEffect(() => {
		void setFormats(getRegionalFormats());
	});
};
