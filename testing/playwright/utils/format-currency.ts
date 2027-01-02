import type { Page } from "@playwright/test";

import type { CurrencyCode } from "~app/utils/currency";
import { localSettings } from "~tests/frontend/consts";
import { currencyDigits } from "~utils/currency-data";

export const formatBrowserCurrency = (
	page: Page,
	currencyCode: CurrencyCode,
	amount: bigint,
) =>
	page.evaluate(
		({ locale, currency, value, decimals }) =>
			new Intl.NumberFormat(locale, {
				style: "currency",
				currency,
				minimumFractionDigits: decimals,
				maximumFractionDigits: decimals,
			}).format(value as `${number}`),
		{
			locale: localSettings.locale,
			currency: currencyCode,
			value: `${amount}e-${currencyDigits(currencyCode)}`,
			decimals: currencyDigits(currencyCode),
		},
	);
