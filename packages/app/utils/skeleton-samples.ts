export const skeletonSamples = {
	name: ["Mo", "Guillermo", "Ada Lovelace", "Alexander de Gaulle"],
	email: [
		"jo@ex.co",
		"ada@example.com",
		"harry.potter@example.com",
		"joe.francisco.rivera@example.com",
	],
	note: ["Taxi", "Groceries", "Dinner with friends", "Weekend trip"],
	number: ["5", "42.50", "128.75", "1,234.56", "12,500"],
	currency: ["USD", "JPY", "EUR", "GBP", "CHF"],
	amount: ["5 USD", "42.50 USD", "128.75 EUR", "1,234.56 GBP", "12,500 JPY"],
	rate: ["1", "0.9200", "154.25", "0.0065"],
	conversion: [
		"5 EUR → 4 GBP",
		"42.50 USD → 39.10 EUR",
		"1,200 USD → 185,100 JPY",
	],
	item: ["Tea", "Garlic bread", "Margherita pizza", "Sparkling water", "Soup"],
	price: ["5", "12.50", "108.95", "1,200"],
	part: ["1", "2", "0.25", "12", "1.5"],
} as const;
