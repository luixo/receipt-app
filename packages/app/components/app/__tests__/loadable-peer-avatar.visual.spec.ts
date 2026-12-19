import { mergeTests } from "@playwright/test";

import { test as receiptTest } from "~app/features/receipt/__tests__/utils";
import { onlyOn } from "~tests/frontend/tags";

import { test as peerAvatarFixture } from "./peer-avatar.utils";

const test = mergeTests(receiptTest, peerAvatarFixture);

test(
	"Loading skeleton",
	onlyOn.biggest,
	async ({
		openReceipt,
		api,
		mockReceipt,
		peerAvatarSkeleton,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockReceipt({
			generatePeers: () => [],
			generateReceiptItems: () => [],
		});
		const peersGetPause = api.createPause();
		api.mockFirst("peers.get", async ({ input, next }) => {
			if (input.id !== receipt.ownerPeerId) {
				return next();
			}
			await peersGetPause.promise;
			return next();
		});
		await openReceipt(receipt, { awaitCache: false });
		await expectScreenshotWithSchemes("skeleton", {
			locator: peerAvatarSkeleton.first(),
		});
		peersGetPause.resolve();
	},
);

test(
	"Dimmed fallback avatar",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		expectScreenshotWithSchemes,
		peerAvatar,
	}) => {
		const { receipt } = await mockReceipt({
			generatePeers: () => [],
			generateReceiptItems: () => [],
		});
		await openReceipt(receipt);
		await expectScreenshotWithSchemes("dimmed", {
			locator: peerAvatar.last(),
		});
	},
);
