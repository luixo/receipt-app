import { test } from "./receipt-remove-button.utils";

test("Receipt removal menu", async ({
	openPopulatedReceipt,
	removalTrigger,
	removalMenu,
	removeAction,
	removeDialog,
	expectScreenshotWithSchemes,
	skip,
}, testInfo) => {
	skip(testInfo, "only-biggest");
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
});
