export const debtsWithDividers = [
	// unresolved currency that happened before resolve currency
	{
		currencyCode: "GBP",
		amount: 750n,
		notResolved: true,
	},
	// verify an old USD resolution will get a divider
	{
		currencyCode: "USD",
		amount: 1000n,
	},
	{
		currencyCode: "USD",
		amount: -1000n,
	},
	{ dividerCurrencyCode: "USD" },
	// verify a EUR resolution with more than 2 debts get a divider
	{
		currencyCode: "EUR",
		amount: 500n,
	},
	{
		currencyCode: "EUR",
		amount: -400n,
	},
	{
		currencyCode: "EUR",
		amount: -100n,
	},
	{ dividerCurrencyCode: "EUR" },
	// verify another USD resolution
	{
		currencyCode: "USD",
		amount: -500n,
	},
	{
		currencyCode: "USD",
		amount: 500n,
	},
	{ dividerCurrencyCode: "USD" },
	// verify non-resolved debts
	{
		currencyCode: "CNY",
		amount: 10_000n,
		notResolved: true,
	},
	{
		currencyCode: "CNY",
		amount: -9000n,
		notResolved: true,
	},
	// verify mixed resolution
	{
		currencyCode: "USD",
		amount: -500n,
	},
	// unresolved debt of previously resolved currency
	{
		currencyCode: "EUR",
		amount: 1000n,
		notResolved: true,
	},
	{
		currencyCode: "USD",
		amount: 500n,
	},
	{ dividerCurrencyCode: "USD" },
] as const;
