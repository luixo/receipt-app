import { onlyOn } from "~tests/frontend/tags";

import { test } from "./receipt-item.utils";

test(
	"editable quantity",
	onlyOn.smallest,
	async ({
		mockItem,
		openReceipt,
		card,
		itemQuantityField,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockItem();
		await openReceipt(receipt);
		await card.scrollIntoViewIfNeeded();
		await expectScreenshotWithSchemes("quantity", {
			pixelsPreset: "surface",
			locator: itemQuantityField,
		});
	},
);
