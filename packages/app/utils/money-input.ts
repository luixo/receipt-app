import type { CurrencyCode } from "~app/utils/currency";
import type { Locale } from "~app/utils/locale";
import { majorText, parseMinor } from "~app/utils/money";
import { currencyDigits } from "~utils/currencies-2026-09";

export const createMoneyInputFormatter = (
	locale: Locale,
	currencyCode: CurrencyCode | undefined,
	signed = false,
) => {
	const number = new Intl.NumberFormat(locale, { numberingSystem: "latn" });
	// Probe both separators even when the selected currency has no decimals.
	const parts = number.formatToParts(12_345.6);
	const group = parts.find((part) => part.type === "group")?.value;
	const decimal = parts.find((part) => part.type === "decimal")?.value ?? ".";
	const display = new Intl.NumberFormat(locale, {
		numberingSystem: "latn",
		maximumFractionDigits: currencyCode
			? currencyDigits(currencyCode)
			: undefined,
		signDisplay: signed ? "exceptZero" : "auto",
	});

	const format = (value: string, editing: boolean) => {
		if (!editing && currencyCode) {
			const amount = parseMinor(value, currencyCode);
			if (amount !== undefined) {
				return display.format(majorText(amount, currencyCode) as `${number}`);
			}
		}
		return value.replace(".", decimal);
	};

	const normalize = (text: string) => {
		const [whole = ""] = text.split(decimal);
		if (group && whole.includes(group)) {
			// Strip grouping only when the locale would format these digits the same way.
			const unsigned = whole.replace(/^[+-]/, "");
			const digits = unsigned.replaceAll(group, "");
			if (
				/^\d{1,19}$/.test(digits) &&
				number.format(BigInt(digits)) === unsigned
			) {
				return text.replace(unsigned, digits).replace(decimal, ".");
			}
		}
		return text.replace(decimal, ".");
	};
	return { format, normalize };
};
