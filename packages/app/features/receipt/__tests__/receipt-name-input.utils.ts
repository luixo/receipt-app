import type { Locator } from "@playwright/test";

import { test as originalTest } from "./utils";

type Fixtures = {
	nameInput: Locator;
	nameInputWrapper: Locator;
	saveNameButton: Locator;
	openNameEditor: () => Promise<void>;
};

export const test = originalTest.extend<Fixtures>({
	nameInput: ({ page }, use) =>
		use(page.getByRole("textbox", { name: "Receipt name" })),
	nameInputWrapper: ({ page, nameInput }, use) =>
		use(page.getByTestId("input-wrapper").filter({ has: nameInput })),
	saveNameButton: ({ page }, use) =>
		use(page.getByRole("button", { name: "Save receipt name" })),
	openNameEditor: ({ mockReceipt, openReceipt, page }, use) =>
		use(async () => {
			const { receipt } = await mockReceipt({
				generateReceiptItems: () => [],
				generatePeers: () => [],
			});
			await openReceipt(receipt);
			await page
				.getByRole("button", { name: "Edit receipt name" })
				.press("Enter");
		}),
});
