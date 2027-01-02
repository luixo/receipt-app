import type { CurrencyCode } from "~app/utils/currency";
import { CURRENCY_RATE_DECIMALS } from "~app/utils/validation";
import { numberToBigInt, roundedRatio } from "~utils/bigint";
import { currencyDigits } from "~utils/currency-data";

// The quoted rate is in source major units per target major unit.
export const exchangeAmount = (
	amount: bigint,
	from: CurrencyCode,
	to: CurrencyCode,
	rate: number,
) => {
	if (!Number.isFinite(rate) || rate <= 0 || rate >= 1e21) {
		return 0n;
	}
	const scaledRate = numberToBigInt(rate, CURRENCY_RATE_DECIMALS);
	const rateScale =
		10n **
		BigInt(CURRENCY_RATE_DECIMALS + currencyDigits(to) - currencyDigits(from));
	return scaledRate === 0n ? 0n : roundedRatio(amount * rateScale, scaledRate);
};
