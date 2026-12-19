import {
	defaultGenerateDebtsFromReceipt,
	ourDesynced,
	ourNonExistent,
	remapDebts,
} from "~tests/frontend/generators/debts";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./debts.utils";

test(
	"Propagate state",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		propagateDebtsButton,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 2 }),
			generateDebts: (opts) =>
				remapDebts(ourNonExistent)(defaultGenerateDebtsFromReceipt(opts)),
		});
		await openReceipt(receipt);
		await expectScreenshotWithSchemes("propagate", {
			locator: [propagateDebtsButton],
		});
	},
);

test(
	"Sync state",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		updateDebtsButton,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 2 }),
			generateDebts: (opts) =>
				remapDebts(ourDesynced)(defaultGenerateDebtsFromReceipt(opts)),
		});
		await openReceipt(receipt);
		await expectScreenshotWithSchemes("sync", {
			locator: [updateDebtsButton],
		});
	},
);

test(
	"Synced state",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		syncedDebtsButton,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockReceipt({
			generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
		});
		await openReceipt(receipt);
		await expectScreenshotWithSchemes("synced", {
			locator: [syncedDebtsButton],
		});
	},
);
