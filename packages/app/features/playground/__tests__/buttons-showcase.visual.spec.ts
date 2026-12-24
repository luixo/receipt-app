import { onlyOn } from "~tests/frontend/tags";

import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("Buttons");

for (const { name, details, group } of cases) {
	test(name, details, ({ expectGroupScreenshot }) =>
		expectGroupScreenshot(group),
	);
}

test(
	"Button keyboard focus ring",
	onlyOn.biggest,
	async ({ showcaseSection, expectScreenshotWithSchemes }) => {
		const button = showcaseSection("Individual buttons").getByRole("button", {
			name: "primary",
			exact: true,
		});
		await button.focus();
		await expectScreenshotWithSchemes("button-focus", {
			locator: button,
			shift: -5,
			expandPixels: 5,
			hideStickyMenu: true,
		});
	},
);
