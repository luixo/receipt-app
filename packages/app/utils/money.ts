import type { CurrencyCode } from "~app/utils/currency";
import { roundedRatio } from "~utils/bigint";
import { currencyDigits } from "~utils/currency-data";

export const rescaleMinor = (
	amount: bigint,
	from: CurrencyCode,
	to: CurrencyCode,
) => {
	const digitsFrom = currencyDigits(from);
	const digitsTo = currencyDigits(to);
	if (digitsFrom === digitsTo) {
		return { value: amount, loss: false };
	}
	const numerator = amount * 10n ** BigInt(digitsTo);
	const denominator = 10n ** BigInt(digitsFrom);
	return {
		value: roundedRatio(numerator, denominator),
		loss: numerator % denominator !== 0n,
	};
};
