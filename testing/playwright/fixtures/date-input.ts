import type { Locator } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { localSettings } from "~tests/frontend/consts";

type DateInputFixtures = {
	dateInput: (overrideName?: string) => Locator;
	fillDate: (field: Locator, date: Temporal.PlainDate) => Promise<void>;
	expectDate: (field: Locator, date: Temporal.PlainDate) => Promise<void>;
};

export const dateInputFixtures = test.extend<DateInputFixtures>({
	dateInput: ({ page }, use) =>
		use((fieldName = "Date") =>
			page.getByRole("textbox", { name: fieldName, exact: true }),
		),
	fillDate: ({}, use) => use((field, date) => field.fill(date.toString())),
	expectDate: ({}, use) =>
		use((field, date) =>
			expect(field).toHaveValue(
				date.toLocaleString(localSettings.locale, { dateStyle: "medium" }),
			),
		),
});
