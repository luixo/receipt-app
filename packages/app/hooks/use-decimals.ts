import React from "react";

import { PART_DECIMALS } from "~app/utils/validation";

const partsDecimalsPower = 10 ** PART_DECIMALS;
export const useRoundParts = () =>
	React.useCallback(
		(input: number) =>
			Math.round(input * partsDecimalsPower) / partsDecimalsPower,
		[],
	);
