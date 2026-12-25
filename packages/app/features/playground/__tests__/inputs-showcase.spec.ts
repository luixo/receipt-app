import { mergeTests } from "@playwright/test";

import { expect } from "~tests/frontend/fixtures";
import { i18nFixtures } from "~tests/frontend/fixtures/i18n";

import { showcaseTest } from "./utils";

const test = mergeTests(showcaseTest("Inputs"), i18nFixtures);

test("Changing the UI language preserves the regional date order", async ({
	changeLanguage,
	showcaseSection,
}) => {
	const firstSegment = showcaseSection("Date inputs")
		.getByRole("spinbutton")
		.first();
	await expect(firstSegment).toHaveAccessibleName(/^month/i);
	await changeLanguage("ru");
	await expect(firstSegment).toHaveAccessibleName(/^month/i);
});

test.describe("Live regional settings", () => {
	// Let the test change Chromium's locale after the page has mounted.
	test.use({ locale: "" });

	test("The field switches from US to British dates without a reload", async ({
		page,
		showcaseSection,
	}) => {
		const firstSegment = showcaseSection("Date inputs")
			.getByRole("spinbutton")
			.first();
		const session = await page.context().newCDPSession(page);
		const changeRegion = async (locale: string) => {
			await session.send("Emulation.setLocaleOverride", { locale });
			await page.evaluate(() => dispatchEvent(new Event("languagechange")));
		};
		await changeRegion("en-US");
		await expect(firstSegment).toHaveAccessibleName(/^month/i);
		await changeRegion("en-GB");
		await expect(firstSegment).toHaveAccessibleName(/^day/i);
	});
});

test("Autocomplete suggestions close with the arrow or Escape after typing", async ({
	page,
	showcaseSection,
}) => {
	await showcaseSection("Autocomplete").scrollIntoViewIfNeeded();
	const arrow = page.getByRole("button", {
		name: "Show suggestions Fruit",
		includeHidden: true,
	});
	const fruit = page.getByRole("combobox", { name: "Fruit" });
	const listbox = page.getByRole("listbox");
	await arrow.click();
	await expect(page.getByRole("option", { name: "Apple" })).toBeVisible();
	await page.keyboard.type("lem");
	await expect(fruit).toHaveValue("lem");
	await expect(page.getByRole("option")).toHaveText("Lemon");
	await arrow.click();
	await expect(listbox).toBeHidden();
	await arrow.click();
	await expect(listbox).toBeVisible();
	await fruit.press("Escape");
	await expect(listbox).toBeHidden();
	await expect(fruit).toHaveValue("lem");
});

test("Autocomplete filters groups and selects a match", async ({
	page,
	showcaseSection,
}) => {
	const section = showcaseSection("Autocomplete");
	await section.scrollIntoViewIfNeeded();
	const fruit = page.getByRole("combobox", { name: "Fruit", exact: true });
	await fruit.fill("Mango");
	await expect(fruit).toHaveAttribute("aria-expanded", "false");
	await expect(fruit).toHaveAccessibleDescription("No fruit found");
	await fruit.fill("lem");
	await expect(fruit).toHaveAttribute("aria-expanded", "true");
	await expect(page.getByRole("option")).toHaveText("Lemon");
	await page.getByRole("option", { name: "Lemon" }).click();
	await expect(fruit).toHaveAttribute("aria-expanded", "false");
	await expect(fruit).toHaveValue("Lemon");
	await expect(page.getByText("Selected: Lemon")).toBeVisible();
	await expect(page.getByRole("combobox", { name: "Locked" })).toBeDisabled();
	await section.getByRole("button", { name: "Clear input" }).click();
	await expect(fruit).toHaveValue("");
	await expect(section.getByText("Selected: none")).toBeVisible();
});

test("Uncontrolled input clears both its default and edited values", async ({
	showcaseSection,
}) => {
	const inputs = showcaseSection("Basic text inputs");
	const name = inputs.getByRole("textbox", { name: "Receipt name" });
	const clear = inputs.getByRole("button", { name: "Clear input" });
	await clear.press("Enter");
	await expect(name).toHaveValue("");
	await expect(clear).toBeHidden();
	await name.fill("New receipt");
	await clear.click();
	await expect(name).toHaveValue("");
});

test("Pick a distant date by month and year", async ({
	showcaseSection,
	page,
}) => {
	const dates = showcaseSection("Date inputs");
	await dates.getByRole("button").first().click();
	const calendar = page.getByRole("dialog", { name: "Date" });
	await calendar
		.getByRole("combobox", { name: /year/i })
		.selectOption({ label: "2016" });
	await calendar
		.getByRole("combobox", { name: /month/i })
		.selectOption({ label: "February" });
	await calendar.getByRole("gridcell").filter({ hasText: /^14$/ }).click();
	await expect(calendar).toBeHidden();
	await expect(dates.getByText("Selected: 2016-02-14")).toBeVisible();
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
