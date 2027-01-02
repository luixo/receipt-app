import * as React from "react";

import { StoreDataContext } from "~app/utils/store-data";

export const useSsrNow = () => {
	const { isFirstRender, extra } = React.use(StoreDataContext);
	return isFirstRender ? extra.nowTimestamp : undefined;
};
