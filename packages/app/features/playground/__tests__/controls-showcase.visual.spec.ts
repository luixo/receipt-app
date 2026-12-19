import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { visualShowcase } from "./utils";

const { test, cases } = visualShowcase("Controls", { Selection: ["biggest"] });

for (const { name, details, group } of cases) {
	test(name, details, ({ expectGroupScreenshot }) =>
		expectGroupScreenshot(group),
	);
}

test(
	"Open multi-select",
	onlyOn.middle,
	async ({ page, showcaseSection, expectScreenshotWithSchemes }) => {
		await showcaseSection(
			"Single and multiple selection",
		).scrollIntoViewIfNeeded();
		await page.getByText("Choose fruit").click();
		await expect(page.getByRole("option", { name: "Banana" })).toBeDisabled();
		await page.getByRole("option", { name: "Apple" }).click();
		await expect(page.getByRole("option", { selected: true })).toHaveText(
			"Apple",
		);
		await expectScreenshotWithSchemes("multi-select", {
			locator: page.getByRole("listbox"),
			pixelsPreset: "surface",
			shift: 5,
			hideStickyMenu: true,
		});
	},
);

for (const [role, name] of [
	["checkbox", "Unchecked"],
	["switch", "md switch"],
] as const) {
	test(
		`${role} keyboard focus ring`,
		onlyOn.biggest,
		async ({ page, expectScreenshotWithSchemes }) => {
			const control = page.getByRole(role, { name });
			await control.focus();
			await expectScreenshotWithSchemes(`${role}-focus`, {
				locator: page.locator("label").filter({ has: control }),
				shift: -5,
				expandPixels: 5,
				hideStickyMenu: true,
			});
		},
	);
}

test(
	"Select keyboard focus ring",
	onlyOn.biggest,
	async ({ page, expectScreenshotWithSchemes }) => {
		const select = page.getByRole("button", { name: "Choose fruit" });
		await select.focus();
		await expect(select).toBeFocused();
		await expectScreenshotWithSchemes("select-focus", {
			locator: select,
			shift: -5,
			expandPixels: 5,
			hideStickyMenu: true,
		});
	},
);
