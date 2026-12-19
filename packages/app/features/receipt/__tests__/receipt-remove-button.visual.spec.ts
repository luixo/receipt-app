import { onlyOn } from "~tests/frontend/tags";

import { test } from "./receipt-remove-button.utils";

test(
	"Receipt removal menu",
	onlyOn.biggest,
	async ({
		openPopulatedReceipt,
		removalTrigger,
		removalMenu,
		removeAction,
		removeDialog,
		expectScreenshotWithSchemes,
	}) => {
		await openPopulatedReceipt();
		await removalTrigger.click();
		await expectScreenshotWithSchemes("remove-menu", {
			locator: removalMenu,
			pixelsPreset: "surface",
			shift: 8,
		});
		await removeAction.click();
		await expectScreenshotWithSchemes("confirm-removal", {
			locator: removeDialog,
			pixelsPreset: "surface",
			shift: 8,
		});
	},
);
