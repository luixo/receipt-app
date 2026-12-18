import type { Locator } from "@playwright/test";
import { capitalize } from "remeda";

import type { ShowcaseTab } from "~app/features/playground/consts";
import { test as originalTest } from "~tests/frontend/fixtures";

export const test = originalTest.extend<{
	openShowcaseTab: (tab: ShowcaseTab) => Promise<void>;
	showcaseGroup: (title: string) => Locator;
	showcaseSection: (title: string) => Locator;
}>({
	showcaseGroup: ({ page }, use) =>
		use((title) => page.getByTestId(`showcase-group-${title}`)),
	showcaseSection: ({ page }, use) =>
		use((title) => page.getByTestId(`showcase-section-${title}`)),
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
