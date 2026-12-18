import { capitalize } from "remeda";

import type { ShowcaseTab } from "~app/features/playground/consts";
import { test as originalTest } from "~tests/frontend/fixtures";

export const test = originalTest.extend<{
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
