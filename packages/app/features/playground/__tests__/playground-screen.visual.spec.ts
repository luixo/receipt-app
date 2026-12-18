import path from "node:path";
import { capitalize } from "remeda";

import { buttonVariants, showcaseTabs } from "~app/features/playground/consts";
import { expect } from "~tests/frontend/fixtures";

import { test } from "./utils";

for (const showcaseTab of showcaseTabs) {
	test(`Playground: ${showcaseTab}`, async ({
		openShowcaseTab,
		page,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab(showcaseTab);
		await expectScreenshotWithSchemes(showcaseTab.toLowerCase(), {
			fullPage: true,
			locator: page.getByRole("tabpanel", {
				name: capitalize(showcaseTab),
				exact: true,
			}),
			hideStickyMenu: true,
			mask: [page.getByTestId("playground-tabs")],
		});
	});
}

test.describe("Openables", () => {
	test("Open multi-select", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByText("Choose fruit").click();
		await page.getByRole("option", { name: "Apple" }).click();
		await expect(page.getByRole("option", { selected: true })).toHaveText(
			"Apple",
		);
		await expectScreenshotWithSchemes("multi-select", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 5,
			hideStickyMenu: true,
		});
	});

	test("Open modal", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByRole("button", { name: "Open modal" }).click();
		await expectScreenshotWithSchemes("open-modal", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 1,
			hideStickyMenu: true,
		});
	});

	test("Open dropdown", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByRole("button", { name: "Open menu" }).click();
		await expectScreenshotWithSchemes("dropdown", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 8,
			hideStickyMenu: true,
		});
	});

	test("Autocomplete suggestions", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("inputs");
		await page.getByRole("combobox", { name: "Fruit" }).click();
		await expect(page.getByRole("option", { name: "Apple" })).toBeVisible();
		await expectScreenshotWithSchemes("autecomplete", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 6,
			hideStickyMenu: true,
		});
	});

	test("Hover tooltip", async ({
		page,
		openShowcaseTab,
		expectTooltip,
		expectScreenshotWithSchemes,
		skip,
	}, testInfo) => {
		skip(testInfo, "only-biggest");
		await openShowcaseTab("dialog");
		await expectTooltip(
			page.getByText("Hover or press for tooltip"),
			"Tooltip content",
		);
		await expect(page.getByRole("tooltip")).toBeVisible();
		await expectScreenshotWithSchemes("hover", {
			locator: page.getByRole("tooltip"),
			pixelsPreset: "surface",
			shift: 6,
			hideStickyMenu: true,
		});
	});

	test("Open date picker", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("inputs");
		await page
			.getByRole("textbox", { name: "Date", exact: true })
			.first()
			.click();
		const calendar = modal();
		await expect(calendar.getByRole("grid")).toBeVisible();
		await expectScreenshotWithSchemes("calendar", {
			locator: calendar,
			hideStickyMenu: true,
			pixelsPreset: "surface",
			shift: 12,
		});
	});

	test("Confirm dialog", async ({
		page,
		openShowcaseTab,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		await page.getByRole("button", { name: "Discard changes" }).click();
		await expectScreenshotWithSchemes("confirm", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 12,
			hideStickyMenu: true,
		});
	});

	test("Active loading overlay", async ({
		openShowcaseTab,
		showcaseSection,
		loader,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("dialog");
		const overlay = showcaseSection("Overlay");
		await overlay.getByRole("switch").press("Space");
		await expect(overlay.locator(loader)).toBeVisible();
		await expectScreenshotWithSchemes("overlay-loading", {
			locator: overlay,
			expandPixels: 12,
			hideStickyMenu: true,
		});
	});

	test("Autocomplete with no matches", async ({
		openShowcaseTab,
		page,
		modal,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("inputs");
		await page.getByRole("combobox", { name: "Fruit" }).fill("Mango");
		await expectScreenshotWithSchemes("empty", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 6,
			hideStickyMenu: true,
		});
	});

	for (const title of ["Success", "Warning", "Error"] as const) {
		test(`${title} toast`, async ({
			openShowcaseTab,
			page,
			toast,
			expectScreenshotWithSchemes,
			skip,
		}, testInfo) => {
			skip(testInfo, "only-biggest");
			await openShowcaseTab("dialog");
			await page.getByRole("button", { name: title, exact: true }).click();
			await expectScreenshotWithSchemes(`toast/${title.toLowerCase()}`, {
				locator: toast,
				pixelsPreset: "overlay",
				hideStickyMenu: true,
				shift: -2,
			});
		});
	}

	test("Expanded accordion", async ({
		openShowcaseTab,
		showcaseSection,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab("misc");
		const accordion = showcaseSection("Accordion");
		await accordion.getByRole("button", { name: "First" }).click();
		await expectScreenshotWithSchemes("accordion-expanded", {
			locator: accordion,
			hideStickyMenu: true,
		});
	});
});

test.describe("Focus", () => {
	for (const buttonVariant of buttonVariants) {
		test(`Button focus ring: ${capitalize(buttonVariant)}`, async ({
			page,
			openShowcaseTab,
			expectScreenshotWithSchemes,
			skip,
		}, testInfo) => {
			skip(testInfo, "only-biggest");
			await openShowcaseTab("buttons");
			const firstButton = page
				.getByRole("button", { name: buttonVariant })
				.first();
			await firstButton.focus();
			await expect(firstButton).toBeFocused();
			await expectScreenshotWithSchemes(`button-focus/${buttonVariant}`, {
				locator: firstButton,
				pixelsPreset: "surface",
				shift: [-2, 20],
				expandPixels: 5,
				hideStickyMenu: true,
			});
		});
	}

	test("Keyboard focus on an overflowing tab", async ({
		openShowcaseTab,
		page,
		expectScreenshotWithSchemes,
		skip,
	}, testInfo) => {
		skip(testInfo, "only-biggest");
		await openShowcaseTab("links");
		const panel = page.getByRole("tabpanel", { name: "Links" });
		const tab = panel.getByRole("tab", { name: "Recent" });
		await tab.focus();
		await expectScreenshotWithSchemes("last-tab", {
			locator: panel.getByRole("tablist"),
			expandPixels: 4,
			hideStickyMenu: true,
		});
	});
});

test("Image cropper with a loaded image", async ({
	page,
	openShowcaseTab,
	showcaseSection,
	expectScreenshotWithSchemes,
}) => {
	await openShowcaseTab("misc");
	const cropper = showcaseSection("Image Cropper");
	const chooser = page.waitForEvent("filechooser");
	await cropper.getByRole("button", { name: "Choose image to crop" }).click();
	const fileChooser = await chooser;
	await fileChooser.setFiles(
		path.resolve(
			import.meta.dirname,
			"../../../../../apps/mobile/assets/app-icon.png",
		),
	);
	await cropper.scrollIntoViewIfNeeded();
	await expectScreenshotWithSchemes("image-cropper", {
		locator: cropper,
		hideStickyMenu: true,
	});
});
