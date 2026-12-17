import { capitalize, keys } from "remeda";

import { showcases } from "~app/features/playground/showcases";
import { test } from "~tests/frontend/fixtures";

export const tabs = keys(showcases);

for (const tab of tabs) {
	test(`Playground: ${tab}`, async ({
		page,
		api,
		expectScreenshotWithSchemes,
	}) => {
		await api.mockUtils.authPage();
		await page.navigate({ to: "/playground" });
		const tabElement = page.getByRole("tab", {
			name: capitalize(tab),
			exact: true,
		});
		await tabElement.scrollIntoViewIfNeeded();
		await tabElement.click();
		await expectScreenshotWithSchemes(tab.toLowerCase(), {
			fullPage: true,
			locator: page.getByRole("tabpanel"),
			hideStickyMenu: true,
			mask: [page.getByTestId("playground-tabs")],
		});
	});
}
