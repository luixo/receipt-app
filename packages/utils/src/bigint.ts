// Largest signed PostgreSQL bigint. Mirrored debts must fit in either direction.
export const MAX_BIGINT = 9_223_372_036_854_775_807n;

export const absBigInt = (value: bigint) => (value < 0n ? -value : value);

export const numberToBigInt = (value: number, fractionDigits: number) =>
	BigInt(value.toFixed(fractionDigits).replace(".", ""));

export const bigIntToNumber = (value: bigint, fractionDigits: number) =>
	Number(value) / 10 ** fractionDigits;

// Round to nearest, ties away from zero. The denominator must be positive.
export const roundedRatio = (numerator: bigint, denominator: bigint) => {
	const rounded = (absBigInt(numerator) + denominator / 2n) / denominator;
	return numerator < 0n ? -rounded : rounded;
};
