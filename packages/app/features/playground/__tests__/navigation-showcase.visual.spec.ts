import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("Navigation");

for (const { name, details, group } of cases) {
	test(name, details, ({ expectGroupScreenshot }) =>
		expectGroupScreenshot(group),
	);
}

test(
	"Keyboard focus on an overflowing tab",
	onlyOn.biggest,
	async ({ page, expectScreenshotWithSchemes }) => {
		const panel = page.getByRole("tabpanel", { name: "Navigation" });
		await panel.getByRole("tab", { name: "Recent" }).press("End");
		const last = panel.getByRole("tab", { name: "Archived receipts" });
		await expect(last).toHaveCSS("white-space", "nowrap");
		await expect(last).toBeFocused();
		// Chromium rounds the scroll position to a whole pixel.
		await expect(last).toBeInViewport({ ratio: 0.999 });
		await expect(panel.getByText("Selected: Archived receipts")).toBeVisible();
		await expectScreenshotWithSchemes("last-tab", {
			locator: panel.getByRole("tablist"),
			expandPixels: 4,
			hideStickyMenu: true,
		});
	},
);

test(
	"Link keyboard focus ring",
	onlyOn.biggest,
	async ({ page, expectScreenshotWithSchemes }) => {
		const link = page.getByRole("link", { name: "Login link" });
		await link.focus();
		await expectScreenshotWithSchemes("link-focus", {
			locator: link,
			shift: -5,
			expandPixels: 5,
			hideStickyMenu: true,
		});
	},
);
