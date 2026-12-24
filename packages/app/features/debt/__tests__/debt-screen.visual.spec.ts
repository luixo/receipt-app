import { mergeTests } from "@playwright/test";

import { onlyOn } from "~tests/frontend/tags";

import {
	test as debtControlButtonsTest,
	generateDebtWithUpdated,
} from "./debt-control-buttons.utils";
import { test as localTest } from "./debt-screen.utils";

const test = mergeTests(localTest, debtControlButtonsTest);

test(
	"Screen",
	onlyOn.mobile,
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
		await expectScreenshotWithSchemes("screen", {
			mask: [acceptIntentionButton],
		});
	},
);
