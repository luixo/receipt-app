import { MONEY_DECIMALS } from "~app/utils/currency";
import type { Locale } from "~app/utils/locale";

// Form state uses ungrouped digits and a dot regardless of the editing locale.
const inputFormatter = new Intl.NumberFormat("en-US", {
	useGrouping: false,
	maximumFractionDigits: MONEY_DECIMALS,
});

export const toMoneyInput = (amount: bigint) =>
	inputFormatter.format(`${amount}e-${MONEY_DECIMALS}` as `${number}`);

export const parseMinor = (text: string) => {
	const match =
		/^(?<sign>[+-]?)(?<whole>\d{1,19})(?:\.(?<fraction>\d*))?$/.exec(text);
	if (!match?.groups) {
		return undefined;
	}
	const { sign, whole, fraction = "" } = match.groups;
	if (fraction.length > MONEY_DECIMALS) {
		return undefined;
	}
	const amount = BigInt(`${whole}${fraction.padEnd(MONEY_DECIMALS, "0")}`);
	return sign === "-" ? -amount : amount;
};

export const createMoneyInputFormatter = (locale: Locale, signed = false) => {
	const number = new Intl.NumberFormat(locale, { numberingSystem: "latn" });
	const parts = number.formatToParts(12_345.6);
	const group = parts.find((part) => part.type === "group")?.value;
	const decimal = parts.find((part) => part.type === "decimal")?.value ?? ".";
	const display = new Intl.NumberFormat(locale, {
		numberingSystem: "latn",
		maximumFractionDigits: MONEY_DECIMALS,
		signDisplay: signed ? "exceptZero" : "auto",
	});

	const format = (value: string, editing: boolean) => {
		if (!editing) {
			const amount = parseMinor(value);
			if (amount !== undefined) {
				return display.format(`${amount}e-${MONEY_DECIMALS}` as `${number}`);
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
