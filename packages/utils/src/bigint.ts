const absBigInt = (value: bigint) => (value < 0n ? -value : value);

export const numberToBigInt = (value: number, fractionDigits: number) =>
	BigInt(value.toFixed(fractionDigits).replace(".", ""));

export const bigIntToNumber = (value: bigint, fractionDigits: number) =>
	Number(value) / 10 ** fractionDigits;

// Round to nearest, ties away from zero. The denominator must be positive.
export const roundedRatio = (numerator: bigint, denominator: bigint) => {
	const rounded = (absBigInt(numerator) + denominator / 2n) / denominator;
	return numerator < 0n ? -rounded : rounded;
};
