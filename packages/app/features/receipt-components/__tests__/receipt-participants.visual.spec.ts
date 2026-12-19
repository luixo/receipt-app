import { expect } from "~tests/frontend/fixtures";
import { defaultGenerateReceipt } from "~tests/frontend/generators/receipts";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./utils";

test(
	"Empty owner preview and picker",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		participantsPreview,
		participantsPicker,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockReceipt({
			generateReceiptParticipants: () => [],
		});
		await openReceipt(receipt);
		await expectScreenshotWithSchemes("empty-preview", {
			locator: participantsPreview,
		});
		await participantsPreview.click();
		await expect(participantsPicker).toBeVisible();
		await expectScreenshotWithSchemes("empty-owner-picker", {
			locator: participantsPicker,
			pixelsPreset: "surface",
			shift: 1,
		});
	},
);

test(
	"Populated owner picker masks participant rows",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		populatedParticipantsPreview,
		participantsPicker,
		participantRows,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockReceipt();
		await openReceipt(receipt);
		await expectScreenshotWithSchemes("populated-preview", {
			locator: populatedParticipantsPreview,
		});
		await openParticipantsPicker();
		await expect(participantRows.first()).toBeVisible();
		await expectScreenshotWithSchemes("owner-picker", {
			locator: participantsPicker,
			mask: [participantRows],
			pixelsPreset: "surface",
			shift: 1,
		});
	},
);

test(
	"Empty guest picker",
	onlyOn.biggest,
	async ({
		api,
		faker,
		mockReceipt,
		openReceipt,
		participantsPreview,
		participantsPicker,
		expectScreenshotWithSchemes,
	}) => {
		const owner = {
			id: faker.string.uuid(),
			name: "Receipt owner",
			publicName: undefined,
			connectedUser: undefined,
		};
		api.mockUtils.mockPeers(owner);
		const { receipt } = await mockReceipt({
			generateReceiptParticipants: () => [],
			generateReceipt: (opts) => ({
				...defaultGenerateReceipt(opts),
				ownerPeerId: owner.id,
				debts: {
					direction: "incoming",
					id: undefined,
					hasMine: false,
					hasForeign: false,
				},
			}),
		});
		await openReceipt(receipt);
		await participantsPreview.click();
		await expect(participantsPicker).toBeVisible();
		await expectScreenshotWithSchemes("empty-guest-picker", {
			locator: participantsPicker,
			pixelsPreset: "surface",
			shift: 1,
		});
	},
);
