import { capitalize, keys } from "remeda";

import type { ShowcaseType } from "~app/features/playground/showcases";
import { showcases } from "~app/features/playground/showcases";
import { expect, test as originalTest } from "~tests/frontend/fixtures";

export const tabs = keys(showcases);

const test = originalTest.extend<{
	openShowcaseTab: (tab: ShowcaseType) => Promise<void>;
}>({
	openShowcaseTab: ({ api, page }, use) =>
		use(async (tab: ShowcaseType) => {
			await api.mockUtils.authPage();
			await page.navigate({ to: "/playground" });
			const tabElement = page.getByRole("tab", {
				name: capitalize(tab),
				exact: true,
			});
			await tabElement.scrollIntoViewIfNeeded();
			await tabElement.click();
		}),
});

for (const tab of tabs) {
	test(`Playground: ${tab}`, async ({
		openShowcaseTab,
		page,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab(tab);
		await expectScreenshotWithSchemes(tab.toLowerCase(), {
			fullPage: true,
			locator: page.getByRole("tabpanel"),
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
});
