import assert from "node:assert";

import { test } from "~app/features/receipt-components/__tests__/utils";
import {
	defaultGenerateDebtsFromReceipt,
	ourDesynced,
	remapDebts,
} from "~tests/frontend/generators/debts";
import { defaultGenerateReceiptItemsWithConsumers } from "~tests/frontend/generators/receipts";
import { onlyOn } from "~tests/frontend/tags";

test(
	"Missing debt send action",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		expectScreenshotWithSchemes,
		awaitCacheKey,
	}) => {
		const { receipt, peers } = await mockReceipt({ generateDebts: () => [] });
		const [peer] = peers;
		assert.ok(peer);
		await openReceipt(receipt);
		await openParticipantsPicker();
		await participantRow(peer.name).getByTestId("user-avatar").click();
		await awaitCacheKey("receipts.get");
		await expectScreenshotWithSchemes("send-debt", {
			locator: participantRow(peer.name).getByRole("button", {
				name: "Send debt to a peer",
			}),
			pixelsPreset: "surface",
		});
	},
);

test(
	"Mismatched debt update action",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		expectScreenshotWithSchemes,
		awaitCacheKey,
	}) => {
		const { receipt, peers } = await mockReceipt({
			generateDebts: (opts) =>
				remapDebts(ourDesynced)(defaultGenerateDebtsFromReceipt(opts)),
		});
		const [peer] = peers;
		assert.ok(peer);
		await openReceipt(receipt);
		await openParticipantsPicker();
		await participantRow(peer.name).getByTestId("user-avatar").click();
		await awaitCacheKey("receipts.get");
		await expectScreenshotWithSchemes("update-debt", {
			locator: participantRow(peer.name).getByRole("button", {
				name: "Update debt for a peer",
			}),
			pixelsPreset: "surface",
		});
	},
);

test(
	"Zero-balance peer action",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		icon,
		expectScreenshotWithSchemes,
		awaitCacheKey,
	}) => {
		const { receipt, peers } = await mockReceipt({
			generateReceiptItemsWithConsumers: (opts) =>
				defaultGenerateReceiptItemsWithConsumers({
					...opts,
					participants: opts.participants.slice(1),
				}),
		});
		const [peer] = peers;
		assert.ok(peer);
		await openReceipt(receipt);
		await openParticipantsPicker();
		await participantRow(peer.name).getByTestId("user-avatar").click();
		await awaitCacheKey("receipts.get");
		await expectScreenshotWithSchemes("zero-debt", {
			locator: icon("zero").within(participantRow(peer.name)),
			pixelsPreset: "surface",
		});
	},
);
