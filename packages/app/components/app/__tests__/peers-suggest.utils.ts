import type { Locator } from "@playwright/test";
import { test as originalTest } from "@playwright/test";

export type Fixtures = {
	peersSuggest: Locator;
	suggestPopover: Locator;
	suggestInput: (label: string) => Locator;
	suggestOption: (name: string) => Locator;
};

export const test = originalTest.extend<Fixtures>({
	peersSuggest: ({ page }, use) => use(page.getByTestId("peers-suggest")),
	suggestPopover: ({ page }, use) =>
		use(page.getByTestId("autocomplete-popover")),
	suggestInput: ({ page }, use) =>
		use((label) => page.getByRole("combobox", { name: label })),
	suggestOption: ({ page }, use) =>
		use((name) => page.getByRole("option").filter({ hasText: name })),
});
