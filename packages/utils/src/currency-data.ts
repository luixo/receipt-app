import { entries } from "remeda";

import type { CurrencyCode } from "~app/utils/currency";

import exceptions from "./iso-4217-2026-09.json";

const digits = new Map<CurrencyCode, number>(entries(exceptions));
export const currencyDigits = (code: CurrencyCode) => digits.get(code) ?? 2;

const bannedCodes = new Set([
	// SDR (Special Drawing Right)
	"XDR",
]);

export const CURRENCY_CODES: CurrencyCode[] = Intl.supportedValuesOf(
	"currency",
).filter((code) => !bannedCodes.has(code));

export const isCurrencyCode = (input: string): input is CurrencyCode =>
	CURRENCY_CODES.includes(input);
