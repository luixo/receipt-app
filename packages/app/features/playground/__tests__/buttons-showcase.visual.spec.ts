import { onlyOn } from "~tests/frontend/tags";

import { visualShowcase } from "./utils";

const test = visualShowcase("Buttons");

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
