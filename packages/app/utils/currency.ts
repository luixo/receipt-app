import { capitalize } from "remeda";

import type { Locale } from "~app/utils/locale";
import { currencyDigits } from "~utils/currency-data";

export type CurrencyCode = string & {
	__flavor?: "currencyCode";
};

const currencyFormatter = (
	locale: Locale,
	currencyCode: CurrencyCode,
	showCode = true,
) =>
	new Intl.NumberFormat(locale, {
		style: showCode ? "currency" : "decimal",
		currency: currencyCode,
		minimumFractionDigits: currencyDigits(currencyCode),
		maximumFractionDigits: currencyDigits(currencyCode),
	});

export const formatCurrency = (
	locale: Locale,
	currencyCode: CurrencyCode,
	value: bigint,
	{ showCode = true } = {},
) => {
	const formatter = currencyFormatter(locale, currencyCode, showCode);
	return formatter.format(
		`${value}e-${currencyDigits(currencyCode)}` as `${number}`,
	);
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
