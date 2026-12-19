import type { Locator } from "@playwright/test";

import { expect } from "~tests/frontend/fixtures";

export const fillDate = async (field: Locator, date: Temporal.PlainDate) => {
	for (const part of ["year", "month", "day"] as const) {
		const segment = field.getByLabel(new RegExp(`^${part}`, "i"));
		await segment.click();
		await segment.pressSequentially(String(date[part]).padStart(2, "0"));
	}
	await field.getByRole("button").press("Tab");
};

export const expectDate = async (field: Locator, date: Temporal.PlainDate) => {
	for (const part of ["year", "month", "day"] as const) {
		await expect(
			field.getByRole("spinbutton", { name: new RegExp(`^${part}`, "i") }),
		).toHaveAttribute("aria-valuenow", String(date[part]));
	}
};
