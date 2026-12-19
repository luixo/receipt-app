import { mergeTests } from "@playwright/test";
import { isNonNullish } from "remeda";

import { test as debtTest } from "~app/features/debt/__tests__/utils";
import {
	defaultGenerateDebts,
	theirDesynced,
	theirNonExistent,
	theirSynced,
} from "~tests/frontend/generators/debts";
import { onlyOn } from "~tests/frontend/tags";

import { test as debtSyncStatusFixture } from "./debt-sync-status.utils";

const test = mergeTests(debtTest, debtSyncStatusFixture);

test(
	"Out of sync (push)",
	onlyOn.biggest,
	async ({
		mockDebt,
		openDebtScreen,
		debtSyncStatus,
		expectScreenshotWithSchemes,
		mockConnectedAccount,
	}) => {
		const { debt, debtPeer } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map(theirNonExistent).filter(isNonNullish),
		});
		mockConnectedAccount(debtPeer.id);
		await openDebtScreen(debt.id);
		await expectScreenshotWithSchemes("out-of-sync-push", {
			locator: debtSyncStatus,
		});
	},
);

test(
	"In sync",
	onlyOn.biggest,
	async ({
		mockDebt,
		openDebtScreen,
		debtSyncStatus,
		expectScreenshotWithSchemes,
		mockConnectedAccount,
	}) => {
		const { debt, debtPeer } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map(theirSynced).filter(isNonNullish),
		});
		mockConnectedAccount(debtPeer.id);
		await openDebtScreen(debt.id);
		await expectScreenshotWithSchemes("in-sync", {
			locator: debtSyncStatus,
		});
	},
);

test(
	"Out of sync (incoming)",
	onlyOn.biggest,
	async ({
		mockDebt,
		openDebtScreen,
		debtSyncStatus,
		expectScreenshotWithSchemes,
		mockConnectedAccount,
	}) => {
		const { debt, debtPeer } = await mockDebt({
			generateDebts: (opts) =>
				defaultGenerateDebts(opts).map(theirDesynced).filter(isNonNullish),
		});
		mockConnectedAccount(debtPeer.id);
		await openDebtScreen(debt.id);
		await expectScreenshotWithSchemes("out-of-sync-incoming", {
			locator: debtSyncStatus,
		});
	},
);
