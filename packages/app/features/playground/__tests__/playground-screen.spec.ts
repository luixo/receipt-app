import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("Only the enabled sign selector can change direction", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("toggles");
	const groups = page.getByTestId("sign-button-group");
	await expect(groups.getByRole("button", { disabled: true })).toHaveCount(4);
	const negative = groups.getByRole("button", {
		name: "they paid",
		disabled: false,
	});
	await expect(negative).toHaveAttribute("aria-pressed", "false");
	await negative.click();
	await expect(negative).toHaveAttribute("aria-pressed", "true");
});

test("Confirm discarding unsaved changes", async ({
	openShowcaseTab,
	page,
	modal,
}) => {
	await openShowcaseTab("dialog");
	await page.getByRole("button", { name: "Discard changes" }).click();
	await modal().getByRole("button", { name: "Discard", exact: true }).click();
	await expect(page.getByText("Changes discarded")).toBeVisible();
});
