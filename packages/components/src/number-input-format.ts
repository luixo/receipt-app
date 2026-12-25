import type { RegionalFormats } from "~app/utils/store/regional-formats";

// The native number polyfill has limited locale data. Prefer the device's separators.
export const getNumberInputFormat = (
	{ locale, decimalSeparator, groupingSeparator }: RegionalFormats,
	options: Intl.NumberFormatOptions,
) => {
	const formatter = new Intl.NumberFormat(locale, options);
	const format = (value: number) =>
		formatter
			.formatToParts(value)
			.map((part) => {
				if (part.type === "decimal") {
					return decimalSeparator;
				}
				if (part.type === "group") {
					return groupingSeparator ?? "";
				}
				return part.value;
			})
			.join("");
	const parse = (input: string) => {
		let normalized = input.trim();
		if (!normalized) {
			return Number.NaN;
		}
		const [integer] = normalized.split(decimalSeparator);
		if (groupingSeparator && integer?.includes(groupingSeparator)) {
			const ungrouped = integer.replaceAll(groupingSeparator, "");
			// Accept the alternate decimal separator unless the grouping matches exactly.
			if (format(Number(ungrouped)) === integer) {
				normalized = ungrouped + normalized.slice(integer.length);
			}
		}
		return Number(
			normalized.replaceAll(decimalSeparator, ".").replaceAll(",", "."),
		);
	};
	return { format, parse };
};
