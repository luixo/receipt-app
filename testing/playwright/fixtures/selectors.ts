import type { Locator } from "@playwright/test";
import { test } from "@playwright/test";

import type { IconName } from "~components/icons.web";

type SelectorsFixtures = {
	html: Locator;
	icon: (name: IconName) => Locator;
	loader: Locator;
	skeleton: Locator;
	withLoader: (locator: Locator) => Locator;
	modal: (title?: string) => Locator;
	modalCross: Locator;
	errorMessage: (message?: string | RegExp) => Locator;
	emptyCard: (message?: string | RegExp) => Locator;
	backLink: Locator;
	suspendedOverlay: Locator;
	paginationBlock: Locator;
	divider: Locator;
	stickyMenu: Locator;
};

export const selectorsFixtures = test.extend<SelectorsFixtures>({
	html: ({ page }, use) => use(page.locator("html")),
	icon: async ({ page }, use) =>
		use((name) => page.getByTestId(`${name}-icon`)),
	withLoader: async ({ loader }, use) => {
		await use((locator) => locator.filter({ has: loader }));
	},
	modal: async ({ page }, use) => {
		await use((title) =>
			page.locator(
				`section:is([role="dialog"], [role="alertdialog"]):not([data-testid="error-message"])${title ? `[aria-label="${title}"]` : ""}`,
			),
		);
	},
	modalCross: ({ modal }, use) =>
		use(modal().getByRole("button", { name: "Close", exact: true })),
	errorMessage: async ({ page }, use) => {
		await use((message) => {
			const errorMessage = page.getByTestId("error-message");
			if (message !== undefined) {
				return errorMessage.filter({ has: page.getByText(message) });
			}
			return errorMessage;
		});
	},
	loader: ({ page }, use) => use(page.locator('[aria-label="Loading"]')),
	skeleton: ({ page }, use) => use(page.getByTestId("skeleton")),
	emptyCard: async ({ page }, use) => {
		await use((message) => {
			const emptyCard = page.getByTestId("empty-card");
			if (message !== undefined) {
				return emptyCard.filter({ has: page.getByText(message) });
			}
			return emptyCard;
		});
	},
	backLink: ({ page }, use) => use(page.getByTestId("back-link")),
	suspendedOverlay: ({ page }, use) =>
		use(page.getByTestId("suspended-overlay").visible()),
	paginationBlock: ({ page }, use) =>
		use(page.getByTestId("pagination-block").visible()),
	divider: ({ page }, use) => use(page.getByTestId("divider").visible()),
	stickyMenu: ({ page }, use) => use(page.getByTestId("sticky-menu")),
});
