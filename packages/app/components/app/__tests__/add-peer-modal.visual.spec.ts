import { mergeTests } from "@playwright/test";

import { test as addDebtTest } from "~app/features/add-debt/__tests__/utils";
import { expect } from "~tests/frontend/fixtures";
import { onlyOn } from "~tests/frontend/tags";

import { test as addPeerModalFixture } from "./add-peer-modal.utils";
import { test as peersSuggestFixture } from "./peers-suggest.utils";

const test = mergeTests(addDebtTest, peersSuggestFixture, addPeerModalFixture);

test(
	"Empty peer form",
	onlyOn.biggest,
	async ({
		page,
		mockBase,
		suggestInput,
		suggestOption,
		addPeerModal,
		expectScreenshotWithSchemes,
	}) => {
		await mockBase();
		await page.navigate({ to: "/debts/add" });
		await suggestInput("Select a peer").click();
		await suggestOption("Add peer").click();
		await expect(addPeerModal).toBeVisible();
		await expectScreenshotWithSchemes("empty", {
			locator: addPeerModal,
			pixelsPreset: "surface",
			shift: 1,
		});
	},
);

test(
	"Pre-filled peer form",
	onlyOn.biggest,
	async ({
		page,
		faker,
		mockBase,
		suggestInput,
		suggestOption,
		addPeerModal,
		addPeerNameInput,
		expectScreenshotWithSchemes,
	}) => {
		await mockBase();
		await page.navigate({ to: "/debts/add" });
		const input = suggestInput("Select a peer");
		const name = faker.person.firstName();
		await input.click();
		await input.fill(name);
		await suggestOption(`Add peer "${name}"`).click();
		await expect(addPeerNameInput).toHaveValue(name);
		await expectScreenshotWithSchemes("pre-filled", {
			locator: addPeerModal,
			pixelsPreset: "surface",
			shift: 1,
		});
	},
);
