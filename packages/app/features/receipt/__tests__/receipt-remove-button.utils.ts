import type { Locator } from "@playwright/test";

import { defaultGenerateReceiptItems } from "~tests/frontend/generators/receipts";

import { test as originalTest } from "./utils";

type Fixtures = {
	removeDialog: Locator;
	removalTrigger: Locator;
	removeAction: Locator;
	removalMenu: Locator;
	openPopulatedReceipt: () => Promise<void>;
};

export const test = originalTest.extend<Fixtures>({
	removeDialog: ({ modal }, use) => use(modal("Remove modal")),
	removalTrigger: ({ page }, use) =>
		use(page.getByTestId("header-aside").getByRole("button")),
	removeAction: ({ page }, use) =>
		use(page.getByRole("menuitem", { name: "Remove receipt" })),
	removalMenu: ({ page, removeAction }, use) =>
		use(page.getByRole("menu").filter({ has: removeAction })),
	openPopulatedReceipt: ({ mockReceipt, openReceipt }, use) =>
		use(async () => {
			const { receipt } = await mockReceipt({
				generatePeers: () => [],
				generateReceiptItems: (opts) =>
					defaultGenerateReceiptItems(opts).slice(0, 1),
			});
			await openReceipt(receipt);
		}),
});
