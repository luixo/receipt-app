import { TRPCError } from "@trpc/server";

import { fixedTime } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import {
	defaultGenerateReceipt,
	defaultGenerateReceiptPayers,
} from "~tests/frontend/generators/receipts";

import { test } from "./utils";

test("Payer preview shows five avatars and the remaining count", async ({
	mockReceipt,
	openReceipt,
	populatedParticipantsPreview,
}) => {
	const { receipt } = await mockReceipt({
		generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 6 }),
		generateReceiptItems: () => [],
		generateReceipt: (opts) =>
			defaultGenerateReceipt({
				...opts,
				receiptPayers: defaultGenerateReceiptPayers(opts),
			}),
	});
	await openReceipt(receipt);
	await expect(populatedParticipantsPreview).toContainText("paid by");
	await expect(
		populatedParticipantsPreview.getByTestId("user-avatar"),
	).toHaveCount(5);
	await expect(
		populatedParticipantsPreview.getByText("+1", { exact: true }),
	).toBeVisible();
});

test("Populated preview opens the picker with pointer and keyboard", async ({
	mockReceipt,
	openReceipt,
	populatedParticipantsPreview,
	participantsPicker,
	icon,
	page,
}) => {
	const { receipt } = await mockReceipt();
	await openReceipt(receipt);
	await expect(populatedParticipantsPreview).toHaveRole("button");
	await expect(populatedParticipantsPreview.locator("button")).toHaveCount(0);
	await expect(icon("pencil").within(populatedParticipantsPreview)).toHaveCount(
		0,
	);
	await populatedParticipantsPreview.click();
	await expect(
		participantsPicker.getByRole("heading", {
			name: "Participants",
			exact: true,
		}),
	).toBeVisible();
	await page.keyboard.press("Escape");
	for (const key of ["Enter", "Space"]) {
		await expect(participantsPicker).toBeHidden();
		await populatedParticipantsPreview.focus();
		await page.keyboard.press(key);
		await expect(participantsPicker).toBeVisible();
		await page.keyboard.press("Escape");
	}
});

test("Empty preview opens and closes the owner picker", async ({
	mockReceipt,
	openReceipt,
	participantsPicker,
	participantsPreview,
	participantSuggestion,
	page,
}) => {
	const { receipt } = await mockReceipt({
		generateReceiptParticipants: () => [],
	});
	await openReceipt(receipt);
	await participantsPreview.click();
	await expect(participantsPicker).toBeVisible();
	await expect(participantSuggestion).toBeVisible();
	await expect(
		participantsPicker.getByRole("option", { name: /Add peer/ }),
	).toBeHidden();
	await page.keyboard.press("Escape");
	await expect(participantsPicker).toBeHidden();
});

test("Owner picker adds self as an editor, filters selected peers and releases failed selections", async ({
	api,
	mockReceipt,
	openReceipt,
	participantsPicker,
	participantSuggestion,
	page,
	awaitCacheKey,
	snapshotQueries,
	participantRows,
	participantOption,
}) => {
	const { receipt, selfName } = await mockReceipt({
		generateReceiptParticipants: () => [],
	});
	const pause = api.createPause();
	api.mockFirst("receiptParticipants.add", async () => {
		await pause.promise;
		return { createdAt: fixedTime };
	});
	await openReceipt(receipt);
	await page.getByRole("button", { name: "Add participants" }).click();
	const input = participantSuggestion.getByRole("combobox");
	await input.click();
	await expect(participantsPicker).toBeVisible();
	const self = participantOption(selfName);
	await snapshotQueries(
		async () => {
			await self.click();
			await awaitCacheKey("receiptParticipants.add", { pending: 1 });
			await expect(self).toBeHidden();
		},
		{ name: "add-participant-pending" },
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receiptParticipants.add", 1);
		},
		{ name: "add-participant-success" },
	);
	await expect(participantRows).toHaveCount(1);
	await expect(input).toBeVisible();
});

test("Guest picker has no suggestions and shows its empty card", async ({
	mockReceipt,
	openReceipt,
	participantsPicker,
	participantSuggestion,
	page,
	faker,
	api,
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
	expect(receipt.ownerPeerId).not.toBe(receipt.selfPeerId);
	await openReceipt(receipt);
	await page.getByRole("button", { name: "Add participants" }).click();
	await expect(participantsPicker).toContainText("No participants yet");
	await expect(participantSuggestion).not.toBeAttached();
});

test("Failed addition releases the temporary picker selection", async ({
	api,
	mockReceipt,
	openReceipt,
	participantSuggestion,
	page,
	awaitCacheKey,
	verifyToastTexts,
	snapshotQueries,
	participantOption,
}) => {
	const { receipt, selfName } = await mockReceipt({
		generateReceiptParticipants: () => [],
	});
	const mockErrorMessage = `Mock "receiptParticipants.add" error`;
	const pause = api.createPause();
	api.mockFirst("receiptParticipants.add", async () => {
		await pause.promise;
		throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
	});
	await openReceipt(receipt);
	await page.getByRole("button", { name: "Add participants" }).click();
	await participantSuggestion.getByRole("combobox").click();
	const self = participantOption(selfName);
	await snapshotQueries(
		async () => {
			await self.click();
			await awaitCacheKey("receiptParticipants.add", { pending: 1 });
		},
		{
			name: "receipt-participants-add-pending",
		},
	);
	await snapshotQueries(
		async () => {
			pause.resolve();
			await awaitCacheKey("receiptParticipants.add", { error: 1 });
			await verifyToastTexts(`Error adding participant: ${mockErrorMessage}`);
		},
		{
			name: "receipt-participants-add-error",
		},
	);
	await participantSuggestion.getByRole("combobox").click();
	await expect(self).toBeVisible();
});
