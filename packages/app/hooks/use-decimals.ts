import React from "react";

import { partSchemaDecimal } from "~app/utils/validation";

const partsDecimalsPower = 10 ** partSchemaDecimal;
export const useRoundParts = () =>
	React.useCallback(
		(input: number) =>
			Math.round(input * partsDecimalsPower) / partsDecimalsPower,
		[],
	);
