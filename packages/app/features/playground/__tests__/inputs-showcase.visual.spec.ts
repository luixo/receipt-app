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
	async ({ page, modal, showcaseSection, expectScreenshotWithSchemes }) => {
		await showcaseSection("Autocomplete").scrollIntoViewIfNeeded();
		await page.getByRole("combobox", { name: "Fruit" }).click();
		await expect(page.getByRole("option", { name: "Apple" })).toBeVisible();
		await expect(modal().getByText("Citrus")).toBeVisible();
		await expectScreenshotWithSchemes("autocomplete", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 6,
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
		modal,
		showcaseSection,
		expectScreenshotWithSchemes,
	}) => {
		await showcaseSection("Date inputs").scrollIntoViewIfNeeded();
		const date = dateInput().first();
		await fillDate(date, Temporal.PlainDate.from("2024-02-29"));
		await date.click();
		await expect(modal()).toBeVisible();
		await page.mouse.move(0, 0);
		await expectScreenshotWithSchemes("calendar", {
			locator: modal(),
			hideStickyMenu: true,
			pixelsPreset: "surface",
			shift: 12,
		});
	},
);

test(
	"Autocomplete with no matches",
	onlyOn.biggest,
	async ({ page, modal, showcaseSection, expectScreenshotWithSchemes }) => {
		await showcaseSection("Autocomplete").scrollIntoViewIfNeeded();
		await page.getByRole("combobox", { name: "Fruit" }).fill("Mango");
		await expect(modal().getByText("No fruit found")).toBeVisible();
		await expectScreenshotWithSchemes("autocomplete-empty", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 6,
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
			pixelsPreset: "input",
			shift: 10,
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
			pixelsPreset: "input",
			shift: 10,
			expandPixels: 5,
			hideStickyMenu: true,
		});
	},
);
