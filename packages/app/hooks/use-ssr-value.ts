import * as React from "react";

import type { StoreValues } from "~app/utils/store-data";
import { StoreDataContext, defaultGetters } from "~app/utils/store-data";

export const useSsrNow = () => {
	const { isFirstRender, extra } = React.use(StoreDataContext);
	return isFirstRender ? extra.nowTimestamp : undefined;
};

export const useSsrValue = <K extends keyof StoreValues>(
	key: K,
): [StoreValues[K], StoreValues[K]] => {
	const { isFirstRender, values } = React.use(StoreDataContext);
	const [ssrValue] = values[key];
	const getter = defaultGetters[key];
	if (!getter) {
		throw new Error(`Cannot get SSR value for key "${key}"`);
	}
	const localValue = React.useMemo(() => getter(), [getter]);
	if (isFirstRender) {
		return [ssrValue, localValue];
	}
	return [localValue, localValue];
};
