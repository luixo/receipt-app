import type { Page } from "@playwright/test";

import type { CurrencyCode } from "~app/utils/currency";
import { majorText } from "~app/utils/money";
import { localSettings } from "~tests/frontend/consts";
import { currencyDigits } from "~utils/currency-data";

export const formatBrowserCurrency = (
	page: Page,
	currencyCode: CurrencyCode,
	amount: bigint,
) =>
	page.evaluate(
		({ locale, currency, value, digits }) =>
			new Intl.NumberFormat(locale, {
				style: "currency",
				currency,
				minimumFractionDigits: digits,
				maximumFractionDigits: digits,
			}).format(value as `${number}`),
		{
			locale: localSettings.locale,
			currency: currencyCode,
			value: majorText(amount, currencyCode),
			digits: currencyDigits(currencyCode),
		},
	);
