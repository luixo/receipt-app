import type { CurrencyCode } from "~app/utils/currency";

import digits from "./iso-4217-2026-09.json";

// SIX ISO 4217 List One, 2026-09-17, numeric minor units only.
// Migration 0046 uses this snapshot. Changes to precision need a new migration.
export const CURRENCY_CODES: CurrencyCode[] =
	`AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD
BND BOB BOV BRL BSD BTN BWP BYN BZD CAD CDF CHE CHF CHW CLF
CLP CNY COP COU CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB
EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF
IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW
KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT
MOP MRU MUR MVR MWK MXN MXV MYR MZN NAD NGN NIO NOK NPR NZD
OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD
SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS
TMT TND TOP TRY TTD TWD TZS UAH UGX USD USN UYI UYU UYW UZS
VED VES VND VUV WST XAD XAF XCD XCG XOF XPF YER ZAR ZMW ZWG`.split(/\s+/);

const supported = new Set(CURRENCY_CODES);
const exceptions: Partial<Record<CurrencyCode, number>> = digits;

export const isCurrencyCode = (input: string): input is CurrencyCode =>
	supported.has(input);

export const currencyDigits = (code: CurrencyCode) => {
	if (!supported.has(code)) {
		throw new Error(`Unsupported currency "${code}".`);
	}
	return exceptions[code] ?? 2;
};
