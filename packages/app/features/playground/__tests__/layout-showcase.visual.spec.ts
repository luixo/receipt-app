import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("Layout");

for (const { name, details, group } of cases) {
	test(name, details, ({ expectGroupScreenshot }) =>
		expectGroupScreenshot(group),
	);
}

test(
	"Expanded accordion",
	onlyOn.middle,
	async ({ showcaseSection, expectScreenshotWithSchemes }) => {
		const accordion = showcaseSection("Accordion");
		await accordion.getByRole("button", { name: "First" }).click();
		await expect(accordion.getByText("First panel content")).toBeVisible();
		await expectScreenshotWithSchemes("accordion-expanded", {
			locator: accordion,
			shift: [100, 24],
			fullPage: true,
			hideStickyMenu: true,
		});
	},
);

test(
	"Pressable card keyboard focus and activation",
	onlyOn.biggest,
	async ({ page, showcaseSection, expectScreenshotWithSchemes }) => {
		const card = showcaseSection("Card variants").getByRole("button");
		await card.press("Shift+Tab");
		await page.keyboard.press("Tab");
		await expect(card).toBeFocused();
		await expectScreenshotWithSchemes("card", {
			locator: card,
			pixelsPreset: "surface",
			shift: 12,
			expandPixels: 5,
			hideStickyMenu: true,
		});
		await card.press("Enter");
		await expect(card).toHaveText("Dinner for four");
	},
);
