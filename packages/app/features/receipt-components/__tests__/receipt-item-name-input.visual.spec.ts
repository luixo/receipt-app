import { onlyOn } from "~tests/frontend/tags";

import { test } from "./receipt-item.utils";

test(
	"editable name",
	onlyOn.smallest,
	async ({
		mockItem,
		openReceipt,
		card,
		itemName,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockItem();
		await openReceipt(receipt);
		await card.scrollIntoViewIfNeeded();
		await expectScreenshotWithSchemes("name", {
			pixelsPreset: "surface",
			locator: itemName,
		});
	},
);
