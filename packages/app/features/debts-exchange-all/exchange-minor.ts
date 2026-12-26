import { CURRENCY_RATE_DECIMALS } from "~app/utils/validation";
import { numberToBigInt, roundedRatio } from "~utils/bigint";

const rateScale = 10n ** BigInt(CURRENCY_RATE_DECIMALS);

// The quoted rate is in source major units per target major unit.
export const exchangeMinor = (amount: bigint, rate: number) => {
	if (!Number.isFinite(rate) || rate <= 0 || rate >= 1e21) {
		return 0n;
	}
	const scaledRate = numberToBigInt(rate, CURRENCY_RATE_DECIMALS);
	return scaledRate === 0n ? 0n : roundedRatio(amount * rateScale, scaledRate);
};
