import type { Locator } from "@playwright/test";

import type { ExtractFixture } from "~tests/frontend/types";

import { test as receiptsTest } from "./utils";

type Fixtures = {
	mockPagedReceipts: () => Promise<
		Awaited<ReturnType<ExtractFixture<typeof receiptsTest>["mockReceipts"]>>
	>;
	headerAside: Locator;
	filterButton: Locator;
	addReceiptButton: Locator;
	receiptPreview: Locator;
	receiptPreviewNamed: (name: string) => Locator;
	receiptCheckbox: Locator;
	removeReceiptsButton: Locator;
	searchReceiptsInput: Locator;
	emptyItemsBadge: Locator;
	sortToggleButton: Locator;
	filterOption: (name: string) => Locator;
};

export const test = receiptsTest.extend<Fixtures>({
	mockPagedReceipts: ({ mockReceipts }, use) =>
		use(async () => mockReceipts({ amount: 25 })),

	headerAside: ({ page }, use) => use(page.getByTestId("header-aside")),

	filterButton: ({ page }, use) =>
		use(
			page
				.getByTestId("receipt-table")
				.getByRole("button", { name: "Filter receipts" }),
		),

	addReceiptButton: ({ headerAside }, use) =>
		use(headerAside.getByRole("link", { name: "Add receipt" })),

	receiptPreview: ({ page }, use) => use(page.getByTestId("receipt-preview")),

	receiptPreviewNamed: ({ receiptPreview }, use) =>
		use((name) => receiptPreview.filter({ hasText: name })),

	receiptCheckbox: ({ receiptPreview }, use) =>
		use(receiptPreview.getByTestId("checkbox")),

	removeReceiptsButton: ({ paginationBlock }, use) =>
		use(
			paginationBlock.getByRole("button", { name: "Remove selected receipts" }),
		),

	searchReceiptsInput: ({ page }, use) =>
		use(page.getByRole("textbox", { name: "Type to search" })),

	emptyItemsBadge: ({ receiptPreview }, use) =>
		use(receiptPreview.getByTestId("badge")),

	sortToggleButton: ({ page }, use) =>
		use(page.getByRole("button", { name: "Name Issued on" })),

	filterOption: ({ page }, use) =>
		use((name) => page.getByRole("menuitemradio", { name, exact: true })),
});
