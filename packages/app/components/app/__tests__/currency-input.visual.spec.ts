import { mergeTests } from "@playwright/test";

import { test as addDebtTest } from "~app/features/add-debt/__tests__/utils";
import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test as currencyInputFixture } from "./currency-input.utils";

const test = mergeTests(addDebtTest, currencyInputFixture);

test(
	"Selected currency input",
	onlyOn.biggest,
	async ({
		page,
		mockBase,
		currencyInput,
		currencyInputWrapper,
		expectScreenshotWithSchemes,
	}) => {
		await mockBase();
		await page.navigate({ to: "/debts/add" });
		await expect(currencyInput).toBeVisible();
		await expectScreenshotWithSchemes("selected", {
			locator: currencyInputWrapper,
			pixelsPreset: "input",
			shift: 10,
		});
	},
);

test(
	"Pick currency button while loading",
	onlyOn.biggest,
	async ({
		page,
		api,
		mockBase,
		pickCurrencyButton,
		expectScreenshotWithSchemes,
	}) => {
		await mockBase();
		const pause = api.createPause();
		api.mockFirst("currency.getList", async ({ next }) => {
			await pause.promise;
			return next();
		});
		await page.navigate({ to: "/debts/add" });
		await expect(pickCurrencyButton).toBeVisible();
		await expectScreenshotWithSchemes("loading", {
			locator: pickCurrencyButton,
		});
	},
);
