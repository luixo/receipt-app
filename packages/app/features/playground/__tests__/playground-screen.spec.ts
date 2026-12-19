import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

test("Autocomplete filters groups and selects a match", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("inputs");
	const fruit = page.getByRole("combobox", { name: "Fruit", exact: true });
	await fruit.fill("lem");
	await expect(page.getByRole("option")).toHaveText("Lemon");
	await page.getByRole("option", { name: "Lemon" }).click();
	await expect(fruit).toHaveValue("Lemon");
	await expect(page.getByText("Selected: Lemon")).toBeVisible();
	await expect(page.getByRole("combobox", { name: "Locked" })).toBeDisabled();
});

test("A required selection keeps its final item", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("dialog");
	await page.getByRole("button", { name: /Basket/ }).click();
	for (const name of ["Apple", "Cherry", "Passion fruit", "Blood orange"]) {
		await page.getByRole("option", { name }).click();
	}
	await expect(page.getByRole("option", { selected: true })).toHaveText(
		"Blood orange",
	);
});

test("Pending edits respect continuous updates and explicitly disabled inputs", async ({
	openShowcaseTab,
	showcaseSection,
}) => {
	await openShowcaseTab("inputs");
	const inputs = showcaseSection("Input");
	await expect(inputs.getByLabel("Disabled")).toBeDisabled();
	await expect(inputs.getByLabel("Saving name")).toBeDisabled();
	const notes = inputs.getByLabel("Autosaving notes");
	await notes.fill("Extra napkins");
	await expect(notes).toHaveValue("Extra napkins");
});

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

test("Swatches show both theme colors and update in dark mode", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("colors");
	const swatches = page.getByRole("tabpanel").getByRole("img");
	await expect(swatches).toHaveCount(16);
	const background = page.getByRole("img", { name: "Default background" });
	const foreground = page.getByRole("img", { name: "Default foreground" });
	const light = await background.evaluate(
		(el) => getComputedStyle(el).backgroundColor,
	);
	expect(light).not.toBe("rgba(0, 0, 0, 0)");
	await expect(foreground).not.toHaveCSS("background-color", light);
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(background).not.toHaveCSS("background-color", light);
});

test("Slider endpoints respond to the keyboard", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("numbers");
	const zoom = page.getByRole("slider", { name: "Zoom" });
	await zoom.press("ArrowUp");
	await expect(zoom).toHaveValue("2");
	await zoom.press("End");
	await expect(zoom).toHaveValue("5");
	await zoom.press("Home");
	await expect(zoom).toHaveValue("1");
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

test("Number input clamps edits to its bounds", async ({
	openShowcaseTab,
	page,
}) => {
	await openShowcaseTab("numbers");
	const discount = page.getByLabel("Discount (0–100)");
	await discount.fill("125");
	await discount.blur();
	await expect(discount).toHaveValue("100");
	await discount.press("Home");
	await expect(discount).toHaveValue("0");
});
