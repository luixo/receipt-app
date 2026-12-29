export const absBigInt = (value: bigint) => (value < 0n ? -value : value);

export const numberToBigInt = (value: number, fractionDigits: number) =>
	// toFixed uses exponential notation for values at or above 1e21.
	Number.isInteger(value)
		? BigInt(value) * 10n ** BigInt(fractionDigits)
		: BigInt(value.toFixed(fractionDigits).replace(".", ""));

export const bigIntToNumber = (value: bigint, fractionDigits: number) =>
	Number(value) / 10 ** fractionDigits;

// Round to nearest, ties away from zero.
export const roundedRatio = (numerator: bigint, denominator: bigint) => {
	const rounded = (absBigInt(numerator) + denominator / 2n) / denominator;
	return numerator < 0n ? -rounded : rounded;
};
