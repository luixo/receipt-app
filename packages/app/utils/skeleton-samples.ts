import type { CurrencyCode } from "~app/utils/currency";
import { numberToBigInt } from "~utils/bigint";
import { currencyDigits } from "~utils/currency-data";
import type { useRng } from "~utils/random";

export const skeletonSamples = {
	amount: (rng: ReturnType<typeof useRng>, currencyCode: CurrencyCode) =>
		numberToBigInt(rng(10, 500), currencyDigits(currencyCode)),
	name: ["Mo", "Guillermo", "Ada Lovelace", "Alexander de Gaulle"],
	email: [
		"jo@ex.co",
		"ada@example.com",
		"harry.potter@example.com",
		"joe.francisco.rivera@example.com",
	],
	note: ["Taxi", "Groceries", "Dinner with friends", "Weekend trip"],
	item: ["Tea", "Garlic bread", "Margherita pizza", "Sparkling water", "Soup"],
} as const;
