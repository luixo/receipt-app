import { onlyOn } from "~tests/frontend/tags";

import { generateDebtWithUpdated, test } from "./debt-control-buttons.utils";

test(
	"Button",
	onlyOn.biggest,
	async ({
		mockDebt,
		openDebtScreen,
		acceptIntentionButton,
		expectScreenshotWithSchemes,
	}) => {
		const { debt } = await mockDebt({
			generateDebts: generateDebtWithUpdated((updatedAt) =>
				updatedAt.add({ seconds: 1 }),
			),
		});
		await openDebtScreen(debt.id);
		await expectScreenshotWithSchemes("button", {
			locator: acceptIntentionButton,
		});
	},
);

test("Dialog", async ({
	mockDebt,
	openDebtScreen,
	acceptIntentionButton,
	acceptIntentionDialog,
	expectScreenshotWithSchemes,
}) => {
	const { debt } = await mockDebt({
		generateDebts: generateDebtWithUpdated((updatedAt) =>
			updatedAt.add({ seconds: 1 }),
		),
	});
	await openDebtScreen(debt.id);
	await acceptIntentionButton.click();
	await expectScreenshotWithSchemes("dialog", {
		locator: acceptIntentionDialog,
		pixelsPreset: "surface",
		shift: 8,
		noStickyMenuMask: true,
	});
});
