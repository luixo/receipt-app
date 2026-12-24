import { mergeTests } from "@playwright/test";

import { test as addDebtTest } from "~app/features/add-debt/__tests__/utils";
import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test as peersSuggestFixture } from "./peers-suggest.utils";

const test = mergeTests(addDebtTest, peersSuggestFixture);

test(
	"Recently used peers dropdown",
	onlyOn.middle,
	async ({
		page,
		mockBase,
		awaitCacheKey,
		suggestInput,
		suggestPopover,
		expectScreenshotWithSchemes,
	}) => {
		await mockBase();
		await page.navigate({ to: "/debts/add" });
		await awaitCacheKey("peers.suggestTop");
		await suggestInput("Select a peer").click();
		await expect(page.getByText("Recently used")).toBeVisible();
		await expect(suggestPopover).toHaveCSS("opacity", "1");
		await expectScreenshotWithSchemes("recent", {
			locator: suggestPopover,
			pixelsPreset: "surface",
			shift: [200, 8],
		});
	},
);

test(
	"Add peer suggestion for a search",
	onlyOn.middle,
	async ({
		page,
		faker,
		api,
		mockBase,
		suggestInput,
		suggestOption,
		suggestPopover,
		expectScreenshotWithSchemes,
	}) => {
		await mockBase();
		api.mockFirst("peers.suggestTop", { items: [] });
		await page.navigate({ to: "/debts/add" });
		const name = faker.person.firstName();
		const input = suggestInput("Select a peer");
		await input.click();
		await input.fill(name);
		await expect(suggestOption(`Add peer "${name}"`)).toBeVisible();
		await expect(suggestPopover).toHaveCSS("opacity", "1");
		await expectScreenshotWithSchemes("search", {
			locator: suggestPopover,
			pixelsPreset: "surface",
			shift: [200, 8],
		});
	},
);
