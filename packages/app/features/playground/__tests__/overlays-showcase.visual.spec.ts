import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("Overlays");

for (const { name, details, group } of cases) {
	test(name, details, ({ expectGroupScreenshot }) =>
		expectGroupScreenshot(group),
	);
}

test(
	"Open modal",
	onlyOn.middle,
	async ({ page, modal, expectScreenshotWithSchemes }) => {
		await page.getByRole("button", { name: "Open modal" }).click();
		await expectScreenshotWithSchemes("open-modal", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 1,
			hideStickyMenu: true,
		});
	},
);

test(
	"Open dropdown",
	onlyOn.middle,
	async ({ page, expectScreenshotWithSchemes }) => {
		// A pointer press scales the trigger while the menu is being positioned.
		await page.getByRole("button", { name: "Open menu" }).press("ArrowDown");
		await expectScreenshotWithSchemes("dropdown", {
			locator: page.getByRole("menu"),
			pixelsPreset: "surface",
			shift: [80, 18],
			hideStickyMenu: true,
		});
	},
);

test(
	"Scrollable modal without a header or close icon",
	onlyOn.middle,
	async ({ page, modal, modalCross, expectScreenshotWithSchemes }) => {
		await page.getByRole("button", { name: "Review items" }).click();
		const dialog = modal();
		await expect(dialog.getByText("Item 1", { exact: true })).toBeInViewport();
		await expect(modalCross).toHaveCount(0);
		const last = dialog.getByText("Item 20");
		await expect(last).not.toBeInViewport();
		await last.scrollIntoViewIfNeeded();
		await expect(last).toBeInViewport();
		await expectScreenshotWithSchemes("long-modal", {
			locator: dialog,
			pixelsPreset: "surface",
			shift: 12,
			hideStickyMenu: true,
		});
		await dialog.getByRole("button", { name: "Done" }).click();
		await expect(dialog).toBeHidden();
	},
);

test(
	"Hover tooltip",
	onlyOn.biggest,
	async ({ page, expectTooltip, expectScreenshotWithSchemes }) => {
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
	},
);

test(
	"Confirm dialog",
	onlyOn.middle,
	async ({ page, modal, expectScreenshotWithSchemes }) => {
		await page.getByRole("button", { name: "Discard changes" }).click();
		await expectScreenshotWithSchemes("confirm", {
			locator: modal(),
			pixelsPreset: "surface",
			shift: 12,
			hideStickyMenu: true,
		});
	},
);

test(
	"Active loading overlay",
	onlyOn.middle,
	async ({ showcaseSection, loader, expectScreenshotWithSchemes }) => {
		const overlay = showcaseSection("Loading overlay");
		await overlay.getByRole("switch").press("Space");
		await expect(overlay.locator(loader)).toBeVisible();
		await expectScreenshotWithSchemes("overlay-loading", {
			locator: overlay,
			expandPixels: 12,
			shift: -12,
			fullPage: true,
			hideStickyMenu: true,
		});
	},
);
