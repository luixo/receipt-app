import { onlyOn } from "~tests/frontend/tags";

import { test } from "./receipt-item.utils";

test(
	"consumer ratio",
	onlyOn.smallest,
	async ({
		mockItem,
		openReceipt,
		card,
		itemPart,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockItem();
		await openReceipt(receipt);
		await card.scrollIntoViewIfNeeded();
		await itemPart(1, 2).first().scrollIntoViewIfNeeded();
		await expectScreenshotWithSchemes("ratio", {
			pixelsPreset: "surface",
			locator: itemPart(1, 2).first(),
		});
	},
);
