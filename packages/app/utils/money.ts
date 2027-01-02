import type { CurrencyCode } from "~app/utils/currency";
import { roundedRatio } from "~utils/bigint";
import { currencyDigits } from "~utils/currency-data";

export const rescaleMinor = (
	amount: bigint,
	from: CurrencyCode,
	to: CurrencyCode,
) => {
	const delta = currencyDigits(to) - currencyDigits(from);
	if (delta === 0) {
		return amount;
	}
	const factor = 10n ** BigInt(Math.abs(delta));
	return delta > 0 ? amount * factor : roundedRatio(amount, factor);
};
