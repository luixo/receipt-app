import type { Locator } from "@playwright/test";

import type {
	Group,
	Section,
	ShowcaseTab,
} from "~app/features/playground/showcases";
import { showcases } from "~app/features/playground/showcases";
import { expect, test as originalTest } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

export const showcaseTest = <T extends ShowcaseTab>(tab: T) => {
	const test = originalTest.extend<{
		showcaseGroup: (title: Group<T>["title"]) => Locator;
		showcaseSection: (title: Section<T>) => Locator;
	}>({
		showcaseGroup: ({ page }, use) =>
			use((title) => page.getByTestId(`showcase-group-${title}`)),
		showcaseSection: ({ page }, use) =>
			use((title) => page.getByTestId(`showcase-section-${title}`)),
	});

	test.beforeEach(async ({ api, page }) => {
		await api.mockUtils.authPage();
		await page.navigate({ to: "/playground" });
		const tabElement = page.getByRole("tab", { name: tab, exact: true });
		await tabElement.scrollIntoViewIfNeeded();
		await tabElement.click();
	});

	return test;
};

export const visualShowcase = <T extends ShowcaseTab>(
	tab: T,
	extraScreens: Partial<
		Record<Group<T>["title"], ("smallest" | "biggest")[]>
	> = {},
) => {
	const test = showcaseTest(tab);
	const screensFor = (title: Group<T>["title"]) =>
		["middle", ...(extraScreens[title] ?? [])] as const;

	for (const { title, sections } of showcases[tab]) {
		for (const screen of screensFor(title)) {
			test(
				`${tab}: ${title} (${screen})`,
				onlyOn[screen],
				async ({ showcaseGroup, expectScreenshotWithSchemes }) => {
					const group = showcaseGroup(title);
					for (const name of sections) {
						await expect(
							group.getByRole("heading", { level: 3, name, exact: true }),
						).toBeVisible();
					}
					await expectScreenshotWithSchemes(
						title.toLowerCase().replaceAll(" ", "-"),
						{
							locator: group,
							fullPage: true,
							hideStickyMenu: true,
						},
					);
				},
			);
		}
	}
	return test;
};
