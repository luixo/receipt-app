import { onlyOn } from "~tests/frontend/tags";

import { test } from "./receipt-item.utils";

test(
	"editable price",
	onlyOn.smallest,
	async ({
		mockItem,
		openReceipt,
		card,
		itemPriceField,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockItem();
		await openReceipt(receipt);
		await card.scrollIntoViewIfNeeded();
		await expectScreenshotWithSchemes("price", {
			pixelsPreset: "surface",
			locator: itemPriceField,
		});
	},
);
