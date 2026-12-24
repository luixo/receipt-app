import { expect } from "~tests/frontend/fixtures";

import { showcaseTest } from "./utils";

const test = showcaseTest("Inputs");

test("Autocomplete filters groups and selects a match", async ({
	page,
	showcaseSection,
}) => {
	await showcaseSection("Autocomplete").scrollIntoViewIfNeeded();
	const fruit = page.getByRole("combobox", { name: "Fruit", exact: true });
	await fruit.fill("lem");
	await expect(fruit).toHaveAttribute("aria-expanded", "true");
	await expect(page.getByRole("option")).toHaveText("Lemon");
	await page.getByRole("option", { name: "Lemon" }).click();
	await expect(fruit).toHaveAttribute("aria-expanded", "false");
	await expect(fruit).toHaveValue("Lemon");
	await expect(page.getByText("Selected: Lemon")).toBeVisible();
	await expect(page.getByRole("combobox", { name: "Locked" })).toBeDisabled();
});

test("Pending edits respect continuous updates and explicitly disabled inputs", async ({
	showcaseSection,
}) => {
	const inputs = showcaseSection("Pending edits");
	await expect(inputs.getByLabel("Disabled")).toBeDisabled();
	await expect(inputs.getByLabel("Saving name")).toBeDisabled();
	const notes = inputs.getByLabel("Autosaving notes");
	await notes.fill("Extra napkins");
	await expect(notes).toHaveValue("Extra napkins");
});
