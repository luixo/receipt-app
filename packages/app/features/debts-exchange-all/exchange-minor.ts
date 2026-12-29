import { currencyRateSchemaDecimal } from "~app/utils/validation";
import { numberToBigInt, roundedRatio } from "~utils/bigint";

const rateScale = 10n ** BigInt(currencyRateSchemaDecimal);

// The quoted rate is in source major units per target major unit.
export const exchangeAmount = (amount: bigint, rate: number) => {
	if (!Number.isFinite(rate) || rate <= 0 || rate >= 1e21) {
		return 0n;
	}
	const scaledRate = numberToBigInt(rate, currencyRateSchemaDecimal);
	return scaledRate === 0n ? 0n : roundedRatio(amount * rateScale, scaledRate);
};
