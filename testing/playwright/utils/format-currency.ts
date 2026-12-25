import type { Page } from "@playwright/test";

import type { CurrencyCode } from "~app/utils/currency";
import { localSettings } from "~tests/frontend/consts";

export const formatBrowserCurrency = (
	page: Page,
	currencyCode: CurrencyCode,
	amount: number,
) =>
	page.evaluate(
		({ locale, currency, value }) =>
			new Intl.NumberFormat(locale, {
				style: "currency",
				currency,
				minimumFractionDigits: 2,
				maximumFractionDigits: 2,
			}).format(value),
		{ locale: localSettings.locale, currency: currencyCode, value: amount },
	);
