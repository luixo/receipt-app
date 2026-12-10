import { useStoreValue } from "~app/utils/store-data";
import { LIMIT_STORE_NAME } from "~app/utils/store/limit";
import { DEFAULT_LIMIT } from "~app/utils/validation";

export const useDefaultLimit = () =>
	useStoreValue(LIMIT_STORE_NAME)[0] || DEFAULT_LIMIT;
