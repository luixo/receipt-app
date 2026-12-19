import type { Locator } from "@playwright/test";
import assert from "node:assert";

import {
	defaultGenerateDebtsFromReceipt,
	ourDesynced,
	remapDebts,
} from "~tests/frontend/generators/debts";
import {
	defaultGenerateReceipt,
	defaultGenerateReceiptItemsWithConsumers,
	defaultGenerateReceiptPayers,
} from "~tests/frontend/generators/receipts";
import { onlyOn } from "~tests/frontend/tags";

import { test } from "./receipt-participant.utils";

const participantMask = (row: Locator) => [
	row.getByTestId("user-avatar"),
	row.getByTestId("remove-button"),
	row.getByRole("button", { name: "Pick role" }),
];

test(
	"Recalculated consumption and payment with a stale debt",
	onlyOn.biggest,
	async ({
		mockPaidItem,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt, peer } = await mockPaidItem({
			price: 15,
			quantity: 2,
			peerPart: 2,
			ownerPart: 1,
			payer: "peer",
			generateDebts: (opts) =>
				remapDebts(ourDesynced)(defaultGenerateDebtsFromReceipt(opts)),
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await row.getByTestId("user-avatar").click();
		await expectScreenshotWithSchemes("recalculated-debt", {
			locator: row,
			mask: [
				...participantMask(row),
				row.getByRole("button", { name: "+ payer" }),
				row.getByRole("button", { name: "Update debt for a peer" }),
			],
			pixelsPreset: "surface",
		});
	},
);

test(
	"Collapsed, expanded, and dimmed participant rows",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt, peers } = await mockReceipt({
			generateReceiptPayers: (opts) =>
				defaultGenerateReceiptPayers({
					...opts,
					peers: opts.peers,
					addSelf: true,
				}),
			generateReceiptItemsWithConsumers: (opts) =>
				defaultGenerateReceiptItemsWithConsumers({
					...opts,
					participants: opts.participants.slice(1),
				}),
		});
		const [peer, secondPeer] = peers;
		assert.ok(peer);
		assert.ok(secondPeer);
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await expectScreenshotWithSchemes("dimmed-row", {
			locator: row,
			mask: participantMask(row),
			pixelsPreset: "surface",
		});
		const otherRow = participantRow(secondPeer.name);
		await expectScreenshotWithSchemes("collapsed-row", {
			locator: otherRow,
			mask: participantMask(otherRow),
			pixelsPreset: "surface",
		});
		await otherRow.getByTestId("user-avatar").click();
		await expectScreenshotWithSchemes("expanded-row", {
			locator: otherRow,
			mask: participantMask(otherRow),
			pixelsPreset: "surface",
		});
	},
);

test(
	"Guest sees no warnings for other participants",
	onlyOn.biggest,
	async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantsPicker,
		expectScreenshotWithSchemes,
		awaitCacheKey,
	}) => {
		const { receipt, selfPeerId } = await mockReceipt({
			generateReceiptParticipants: ({
				selfPeerId: guestId,
				peers: allPeers,
			}) => {
				const [owner, ...rest] = allPeers;
				assert.ok(owner);
				return [
					{
						peerId: owner.id,
						role: "owner" as const,
						createdAt: Temporal.Now.zonedDateTimeISO(),
					},
					...rest.map((peer) => ({
						peerId: peer.id,
						role: "editor" as const,
						createdAt: Temporal.Now.zonedDateTimeISO(),
					})),
					{
						peerId: guestId,
						role: "editor" as const,
						createdAt: Temporal.Now.zonedDateTimeISO(),
					},
				];
			},
			generateReceipt: (opts) => ({
				...defaultGenerateReceipt(opts),
				ownerPeerId: opts.peers[0]?.id ?? opts.selfPeerId,
				debts: {
					direction: "incoming",
					id: undefined,
					hasMine: false,
					hasForeign: false,
				},
			}),
		});
		api.mockFirst("peers.getForeign", ({ input, next }) =>
			input.id === selfPeerId
				? {
						id: selfPeerId,
						name: "Guest",
						publicName: undefined,
						connectedUser: undefined,
					}
				: next(),
		);
		await openReceipt(receipt);
		await openParticipantsPicker();
		await awaitCacheKey("receipts.get");
		await expectScreenshotWithSchemes("guest-other-participants", {
			locator: participantsPicker,
			mask: [participantsPicker.getByTestId("user-avatar")],
			pixelsPreset: "surface",
			shift: 1,
		});
	},
);

test(
	"Payer part shows the total-parts denominator",
	onlyOn.biggest,
	async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRows,
		expectScreenshotWithSchemes,
	}) => {
		const { receipt } = await mockReceipt({
			generateReceiptPayers: (opts) =>
				defaultGenerateReceiptPayers({ ...opts, addSelf: true }).map(
					(payer) => ({
						...payer,
						part: 2,
					}),
				),
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		await participantRows.first().getByTestId("user-avatar").click();
		await expectScreenshotWithSchemes("payer-total-parts", {
			locator: participantRows.first(),
			mask: participantMask(participantRows.first()),
			pixelsPreset: "surface",
		});
	},
);
