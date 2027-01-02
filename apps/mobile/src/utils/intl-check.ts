import { Alert } from "react-native";

import { registerDevMenuItems } from "expo-dev-client";

import {
	formatCurrency,
	getCurrencyDescription,
	getCurrencySymbol,
} from "~app/utils/currency";
import { MAX_BIGINT } from "~app/utils/validation";
import { CURRENCY_CODES } from "~utils/currency-data";

const check = (label: string, actual: string, expected: string) => {
	if (actual !== expected) {
		throw new Error(`${label}: expected ${expected}, got ${actual}`);
	}
};

const checkIntl = (codes: string[]) => {
	for (const list of [codes, CURRENCY_CODES]) {
		if (!list.includes("USD") || list.includes("XDR")) {
			throw new Error("Expected USD and no XDR in currency lists");
		}
	}
	check(
		"USD",
		formatCurrency("en-US", "USD", MAX_BIGINT),
		"$92,233,720,368,547,758.07",
	);
	const decimal = { showCode: false };
	check("JPY", formatCurrency("en-US", "JPY", 1234n, decimal), "1,234");
	check("BHD", formatCurrency("de-DE", "BHD", -1234n, decimal), "-1,234");
	check(
		"CLF",
		formatCurrency("en-US", "CLF", -MAX_BIGINT, decimal),
		"-922,337,203,685,477.5807",
	);
	check("RUB symbol", getCurrencySymbol("ru-RU", "RUB"), "₽");
	check("Russian plural", new Intl.PluralRules("ru").select(2), "few");
	check(
		"Region",
		new Intl.Locale("en-US", { region: "DE" }).toString(),
		"en-DE",
	);
	check(
		"Arabic digits",
		new Intl.NumberFormat("en-US-u-nu-arab").format(12),
		"١٢",
	);
	const date = Temporal.ZonedDateTime.from(
		"2026-03-08T01:30-05:00[America/New_York]",
	);
	check(
		"DST jump",
		date.add({ hours: 1 }).toPlainTime().toString(),
		"03:30:00",
	);

	for (const code of codes) {
		try {
			for (const locale of ["en-US", "ru-RU"]) {
				if (
					!getCurrencyDescription(locale, code) ||
					!formatCurrency(locale, code, 1234n)
				) {
					throw new Error(`Empty output for ${locale}`);
				}
			}
		} catch (error) {
			throw new Error(`${code}: ${String(error)}`, { cause: error });
		}
	}
};

export const registerIntlCheck = (getServerCodes: () => string[] | undefined) =>
	registerDevMenuItems([
		{
			name: "Check receipt Intl",
			shouldCollapse: true,
			callback: () => {
				const codes = getServerCodes();
				if (!codes?.length) {
					Alert.alert(
						"Open the currency picker first",
						"Wait for the list to load, then retry.",
					);
					return;
				}
				try {
					checkIntl(codes);
					const extra = codes.filter((code) => !CURRENCY_CODES.includes(code));
					Alert.alert(
						"Intl checks passed",
						`${codes.length} server currencies formatted, including ${extra.length} not listed by this device.`,
					);
				} catch (error) {
					Alert.alert("Intl check failed", String(error));
				}
			},
		},
	]);
