import type { Locator } from "@playwright/test";
import { expect, test } from "@playwright/test";

type DateInputFixtures = {
	dateInput: (overrideName?: string) => Locator;
	fillDate: (field: Locator, date: Temporal.PlainDate) => Promise<void>;
	expectDate: (field: Locator, date: Temporal.PlainDate) => Promise<void>;
};

const parts = ["year", "month", "day"] as const;

export const dateInputFixtures = test.extend<DateInputFixtures>({
	dateInput: ({ page }, use) =>
		use((fieldName = "Date") =>
			page.getByRole("group", { name: fieldName, exact: true }),
		),
	fillDate: ({}, use) =>
		use(async (field, date) => {
			for (const part of parts) {
				const segment = field.getByLabel(new RegExp(`^${part}`, "i"));
				await segment.click();
				await segment.pressSequentially(String(date[part]).padStart(2, "0"));
			}
			await field.getByRole("button").press("Tab");
		}),
	expectDate: ({}, use) =>
		use(async (field, date) => {
			for (const part of parts) {
				await expect(
					field.getByRole("spinbutton", { name: new RegExp(`^${part}`, "i") }),
				).toHaveAttribute("aria-valuenow", String(date[part]));
			}
		}),
});
