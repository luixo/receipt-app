import { capitalize } from "remeda";

import type { Locale } from "~app/utils/locale";
import { bigIntToNumber } from "~utils/bigint";

export type CurrencyCode = string & {
	__flavor?: "currencyCode";
};

export const MONEY_DECIMALS = 2;

// Keep NumberInput within 15 significant decimal digits, including hundredths.
export const MONEY_INPUT_LIMIT = 10 ** (15 - MONEY_DECIMALS);
export const toNumberInput = (amount: bigint) => {
	const value = bigIntToNumber(amount, MONEY_DECIMALS);
	return Math.abs(value) < MONEY_INPUT_LIMIT ? value : undefined;
};

const currencyFormatter = (
	locale: Locale,
	currencyCode: CurrencyCode,
	showCode = true,
) =>
	new Intl.NumberFormat(locale, {
		style: showCode ? "currency" : "decimal",
		currency: currencyCode,
		minimumFractionDigits: MONEY_DECIMALS,
		maximumFractionDigits: MONEY_DECIMALS,
	});

export const formatCurrency = (
	locale: Locale,
	currencyCode: CurrencyCode,
	value: bigint,
	{ showCode = true } = {},
) => {
	const formatter = currencyFormatter(locale, currencyCode, showCode);
	// Intl accepts decimal strings, so even large amounts retain every cent.
	return formatter.format(`${value}e-${MONEY_DECIMALS}` as `${number}`);
};

export const getCurrencySymbol = (
	locale: Locale,
	currencyCode: CurrencyCode,
) => {
	const formatter = currencyFormatter(locale, currencyCode);
	const parts = formatter.formatToParts(0);
	const symbolPart = parts.find((part) => part.type === "currency");
	return symbolPart?.value ?? currencyCode;
};

// see https://issues.chromium.org/issues/566540087
const FALLBACK_CODES: Partial<Record<CurrencyCode, string>> = {
	SLE: "Sierra Leonean Leone (SLE)",
	XCG: "Caribbean guilder (Cg. / XCG)",
	ZWG: "Zimbabwean Gold (ZWG)",
};

export const getCurrencyDescription = (
	locale: Locale,
	currencyCode: CurrencyCode,
) => {
	const currencySymbol = getCurrencySymbol(locale, currencyCode);
	const displayName = new Intl.DisplayNames(locale, {
		type: "currency",
		fallback: "none",
	}).of(currencyCode);
	const symbol =
		currencySymbol === currencyCode
			? currencySymbol
			: `${currencySymbol} / ${currencyCode}`;
	if (!displayName) {
		if (FALLBACK_CODES[currencyCode]) {
			return FALLBACK_CODES[currencyCode];
		}
		return symbol;
	}
	if (displayName === symbol) {
		return displayName;
	}
	return `${capitalize(displayName)} (${symbol})`;
};
