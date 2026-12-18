import { capitalize } from "remeda";

import type { ShowcaseTab } from "~app/features/playground/consts";
import { buttonVariants, showcaseTabs } from "~app/features/playground/consts";
import { expect, test as originalTest } from "~tests/frontend/fixtures";

const test = originalTest.extend<{
	openShowcaseTab: (tab: ShowcaseTab) => Promise<void>;
}>({
	openShowcaseTab: ({ api, page }, use) =>
		use(async (tab: ShowcaseTab) => {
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

for (const showcaseTab of showcaseTabs) {
	test(`Playground: ${showcaseTab}`, async ({
		openShowcaseTab,
		page,
		expectScreenshotWithSchemes,
	}) => {
		await openShowcaseTab(showcaseTab);
		await expectScreenshotWithSchemes(showcaseTab.toLowerCase(), {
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
});
