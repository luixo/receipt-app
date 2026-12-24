import { mergeTests } from "@playwright/test";
import assert from "node:assert";

import { test as debtsTest } from "~app/features/debts/__tests__/utils";
import { LIMIT_STORE_NAME } from "~app/utils/store/limit";
import { defaultGenerateDebts } from "~tests/frontend/generators/debts";
import { onlyOn } from "~tests/frontend/tags";

import { test as debtsGroupFixture } from "./debts-group.utils";

const test = mergeTests(debtsTest, debtsGroupFixture);

test(
	"No debts",
	onlyOn.smallest,
	async ({
		openPeerDebtsScreen,
		expectScreenshotWithSchemes,
		mockDebts,
		debtsGroup,
	}) => {
		const {
			peers: [firstPeer],
		} = await mockDebts({
			generateDebts: () => [],
		});
		assert.ok(firstPeer);
		await openPeerDebtsScreen(firstPeer.id);
		await expectScreenshotWithSchemes("empty", {
			locator: debtsGroup,
		});
	},
);

test(
	"Single group",
	onlyOn.smallest,
	async ({
		openPeerDebtsScreen,
		expectScreenshotWithSchemes,
		mockDebts,
		debtsGroup,
	}) => {
		const {
			peers: [firstPeer],
		} = await mockDebts({
			generateDebts: (opts) => defaultGenerateDebts({ ...opts, amount: 1 }),
		});
		assert.ok(firstPeer);
		await openPeerDebtsScreen(firstPeer.id, { awaitDebts: 1 });
		await expectScreenshotWithSchemes("single", {
			locator: debtsGroup,
		});
	},
);

test("Multiple groups with different directions", async ({
	openPeerDebtsScreen,
	expectScreenshotWithSchemes,
	mockDebts,
	debtsGroup,
	cookieManager,
}) => {
	const {
		peers: [firstPeer],
	} = await mockDebts({
		generateDebts: (opts) => defaultGenerateDebts({ ...opts, amount: 20 }),
	});
	await cookieManager.addCookie(LIMIT_STORE_NAME, 25);
	assert.ok(firstPeer);
	await openPeerDebtsScreen(firstPeer.id, { awaitDebts: 20 });
	await expectScreenshotWithSchemes("multiple", {
		locator: debtsGroup,
	});
});
