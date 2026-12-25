import type { CurrencyCode } from "~app/utils/currency";
import { currencyDigits } from "~utils/currency-data";

// React Compiler currently emits undefined for bigint literals inside components and hooks.
export const ZERO_MINOR = 0n;
// Mirrored debts must fit a signed PostgreSQL bigint in either direction.
export const MAX_MINOR = 9_223_372_036_854_775_807n;
export const absMinor = (value: bigint) => (value < 0n ? -value : value);
const scale = (code: CurrencyCode) => 10n ** BigInt(currencyDigits(code));

export const parseMinor = (text: string, code: CurrencyCode) => {
	const digits = currencyDigits(code);
	const match =
		/^(?<sign>[+-]?)(?<whole>\d{1,19})(?:\.(?<fraction>\d*))?$/.exec(text);
	if (!match?.groups) {
		return undefined;
	}
	const { sign, whole, fraction = "" } = match.groups;
	if (fraction.length > digits) {
		return undefined;
	}
	const amount = BigInt(`${whole}${fraction.padEnd(digits, "0")}`);
	if (amount > MAX_MINOR) {
		return undefined;
	}
	return sign === "-" ? -amount : amount;
};

export const majorText = (amount: bigint, code: CurrencyCode) => {
	const digits = currencyDigits(code);
	if (digits === 0) {
		return amount.toString();
	}
	const text = absMinor(amount)
		.toString()
		.padStart(digits + 1, "0");
	const fraction = text.slice(-digits).replace(/0+$/, "");
	return `${amount < 0n ? "-" : ""}${text.slice(0, -digits)}${fraction ? `.${fraction}` : ""}`;
};

// Round once to the nearest minor unit, ties away from zero.
const roundedRatio = (numerator: bigint, denominator: bigint) => {
	const rounded = (absMinor(numerator) + denominator / 2n) / denominator;
	return numerator < 0n ? -rounded : rounded;
};

// An exact result can still exceed MAX_MINOR. Callers decide what they can store.
export const rescaleMinor = (
	amount: bigint,
	from: CurrencyCode,
	to: CurrencyCode,
) => {
	const numerator = amount * scale(to);
	const denominator = scale(from);
	return {
		value: roundedRatio(numerator, denominator),
		loss: numerator % denominator !== 0n,
	};
};

export const rescaleItems = <Item extends { price: bigint }>(
	items: Item[],
	from: CurrencyCode,
	to: CurrencyCode,
) => {
	const result: Item[] = [];
	for (const item of items) {
		const { value: price, loss } = rescaleMinor(item.price, from, to);
		if (loss || absMinor(price) > MAX_MINOR) {
			return undefined;
		}
		result.push({ ...item, price });
	}
	return result;
};

// Quantities and split weights both allow five decimal places.
export const scaledParts = (value: number) =>
	BigInt(value.toFixed(5).replace(".", ""));

type Line = { price: bigint; quantity: number };
export const lineTotal = ({ price, quantity }: Line) =>
	roundedRatio(price * scaledParts(quantity), 100_000n);

export const receiptTotal = (items: Line[]) =>
	items.reduce((sum, item) => sum + lineTotal(item), 0n);

// The quoted rate is in source major units per target major unit.
export const exchangeMinor = (
	amount: bigint,
	from: CurrencyCode,
	to: CurrencyCode,
	rate: number,
) => {
	if (!Number.isFinite(rate) || rate <= 0 || rate >= 1e21) {
		return 0n;
	}
	const scaledRate = BigInt(rate.toFixed(6).replace(".", ""));
	return scaledRate === 0n
		? 0n
		: roundedRatio(amount * scale(to) * 1_000_000n, scale(from) * scaledRate);
};
