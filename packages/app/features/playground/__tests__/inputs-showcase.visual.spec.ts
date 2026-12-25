import path from "node:path";

import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("Inputs", { Search: ["smallest"] });

for (const { name, details, group } of cases) {
	test(name, details, ({ expectGroupScreenshot }) =>
		expectGroupScreenshot(group),
	);
}

test(
	"Autocomplete suggestions",
	onlyOn.biggest,
	async ({ page, showcaseSection, expectScreenshotWithSchemes }) => {
		await showcaseSection("Autocomplete").scrollIntoViewIfNeeded();
		await page.getByRole("button", { name: "Show suggestions Fruit" }).click();
		await expect(page.getByRole("option", { name: "Apple" })).toBeVisible();
		const listbox = page.getByRole("listbox");
		await expect(listbox.getByText("Citrus")).toBeVisible();
		await expectScreenshotWithSchemes("autocomplete", {
			locator: listbox,
			pixelsPreset: "surface",
			shift: 10,
			hideStickyMenu: true,
		});
	},
);

test(
	"Open date picker",
	onlyOn.biggest,
	async ({
		page,
		dateInput,
		fillDate,
		showcaseSection,
		expectScreenshotWithSchemes,
	}) => {
		await showcaseSection("Date inputs").scrollIntoViewIfNeeded();
		const date = dateInput().first();
		await fillDate(date, Temporal.PlainDate.from("2024-02-29"));
		await date.getByRole("button").click();
		await page.mouse.move(0, 0);
		const calendar = page.getByRole("dialog", { name: "Date" });
		await expect(calendar.getByRole("grid")).toBeVisible();
		await expectScreenshotWithSchemes("calendar", {
			locator: calendar,
			hideStickyMenu: true,
			pixelsPreset: "surface",
			shift: 12,
		});
	},
);

test(
	"Autocomplete with no matches",
	onlyOn.biggest,
	async ({ page, showcaseSection, expectScreenshotWithSchemes }) => {
		await showcaseSection("Autocomplete").scrollIntoViewIfNeeded();
		await page.getByRole("combobox", { name: "Fruit" }).fill("Mango");
		await expect(page.getByText("No fruit found")).toBeVisible();
		await expect(page.getByRole("listbox")).toBeHidden();
		await expectScreenshotWithSchemes("autocomplete-empty", {
			locator: showcaseSection("Autocomplete"),
			hideStickyMenu: true,
		});
	},
);

test(
	"Image cropper with a loaded image",
	onlyOn.middle,
	async ({ page, showcaseSection, expectScreenshotWithSchemes }) => {
		const cropper = showcaseSection("Image cropper");
		const chooser = page.waitForEvent("filechooser");
		await cropper.getByRole("button", { name: "Choose image to crop" }).click();
		const fileChooser = await chooser;
		await fileChooser.setFiles(
			path.resolve(
				import.meta.dirname,
				"../../../../../apps/mobile/assets/app-icon.png",
			),
		);
		await expect(cropper.getByText("Crop: 1024 × 1024")).toBeVisible();
		await cropper.scrollIntoViewIfNeeded();
		await expectScreenshotWithSchemes("image-cropper", {
			locator: cropper,
			hideStickyMenu: true,
		});
	},
);

test(
	"Reveal password and hide it again",
	onlyOn.biggest,
	async ({ page, expectScreenshotWithSchemes }) => {
		const password = page.getByLabel("Password type");
		const wrapper = page.getByTestId("input-wrapper").filter({ has: password });
		await wrapper.getByRole("button", { name: "Show password" }).click();
		await expect(password).toHaveAttribute("type", "text");
		await page.mouse.move(0, 0);
		await expectScreenshotWithSchemes("password-visible", {
			locator: wrapper,
			pixelsPreset: "surface",
			shift: [8, 36],
			hideStickyMenu: true,
		});
		await wrapper.getByRole("button", { name: "Hide password" }).press("Space");
		await expect(password).toHaveAttribute("type", "password");
	},
);

test(
	"Input keyboard focus ring",
	onlyOn.biggest,
	async ({ page, expectScreenshotWithSchemes }) => {
		const input = page.getByRole("textbox", { name: "primary" });
		await input.focus();
		await expectScreenshotWithSchemes("input-focus", {
			locator: page.getByTestId("input-wrapper").filter({ has: input }),
			shift: -5,
			expandPixels: 5,
			hideStickyMenu: true,
		});
	},
);
