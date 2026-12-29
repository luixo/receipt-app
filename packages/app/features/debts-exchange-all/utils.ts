import { numberToBigInt, roundedRatio } from "~utils/bigint";

// The quoted rate is in source major units per target major unit.
export const exchangeAmount = (
	amount: bigint,
	decimals: number,
	rate: number,
) => {
	const rateScale = 10n ** BigInt(decimals);
	if (!Number.isFinite(rate) || rate <= 0 || rate >= 1e21) {
		return 0n;
	}
	const scaledRate = numberToBigInt(rate, decimals);
	return scaledRate === 0n ? 0n : roundedRatio(amount * rateScale, scaledRate);
};
