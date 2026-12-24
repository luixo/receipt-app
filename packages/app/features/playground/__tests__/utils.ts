import type { Locator } from "@playwright/test";
import { mergeAll } from "remeda";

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
	const test = showcaseTest(tab).extend<{
		expectGroupScreenshot: (group: Group<T>) => Promise<void>;
	}>({
		expectGroupScreenshot: (
			{ showcaseGroup, expectScreenshotWithSchemes },
			use,
		) =>
			use(async ({ title, sections }) => {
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
			}),
	});

	const screensFor = (title: Group<T>["title"]) =>
		["middle", ...(extraScreens[title] ?? [])] as const;
	const groups: readonly Group<T>[] = showcases[tab];

	return {
		test,
		cases: groups.map((group) => ({
			name: `${tab}: ${group.title}`,
			details: mergeAll(
				screensFor(group.title).map((screen) => onlyOn[screen]),
			) as { tag: string },
			group,
		})),
	};
};
