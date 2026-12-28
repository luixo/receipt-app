import { TRPCError } from "@trpc/server";
import assert from "node:assert";

import type { Debt } from "~app/trpc-types";
import { formatCurrency } from "~app/utils/currency";
import { getParticipantSums } from "~app/utils/receipt-item";
import { fixedTime, localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import {
	defaultGenerateDebtsFromReceipt,
	ourDesynced,
	remapDebts,
	theirDesynced,
	theirNonExistent,
} from "~tests/frontend/generators/debts";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import {
	defaultGenerateReceipt,
	defaultGenerateReceiptItemsWithConsumers,
	defaultGenerateReceiptParticipants,
	defaultGenerateReceiptPayers,
} from "~tests/frontend/generators/receipts";

import { test } from "./receipt-participant.utils";

test.describe("Participant balance", () => {
	const payment = {
		price: 12,
		quantity: 2,
		peerPart: 2,
		ownerPart: 1,
		payer: "peer",
	} as const;

	test("Receipt payer shares reduce the peer debt to zero", async ({
		api,
		page,
		mockPaidItem,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		participantPayerPart,
		awaitCacheKey,
		snapshotQueries,
		icon,
	}) => {
		const { receipt, peer, debt } = await mockPaidItem({
			...payment,
			payer: "receiptOwner",
		});
		const total = payment.price * payment.quantity;
		const consumed =
			(total * payment.peerPart) / (payment.peerPart + payment.ownerPart);
		const money = (value: number) =>
			formatCurrency(localSettings.locale, receipt.currencyCode, value);
		expect(debt.amount).toBe(consumed);
		api.mockFirst("receiptItemConsumers.add", {
			createdAt: fixedTime,
		});
		const edit = api.createPause();
		api.mockFirst("receiptItemConsumers.update", () => edit.promise);
		const removal = api.createPause();
		api.mockFirst("debts.remove", async () => {
			await removal.promise;
			return { reverseRemoved: true };
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await row.getByTestId("user-avatar").click();
		await snapshotQueries(async () => {
			await row.getByRole("button", { name: "+ payer" }).click();
			await awaitCacheKey("receiptItemConsumers.add", 1);
		});
		await expect(row.getByText("Paid", { exact: true })).toBeVisible();
		await expect(
			row.getByText(`Paid ${money(total / 2)} in total`),
		).toBeVisible();
		const warning = row.getByTestId("participant-debt-warning");
		await warning.hover();
		await expect(page.getByRole("tooltip")).toHaveText(
			`Our debt is currently "${money(consumed)}", but it should be "${money(consumed - total / 2)}" according to the receipt.`,
		);
		const part = participantPayerPart(peer.name);
		const remove = row.getByRole("button", { name: "Remove debt for a peer" });
		await snapshotQueries(
			async () => {
				await part.fill(String(payment.peerPart));
				await part.press("Tab");
				await awaitCacheKey("receiptItemConsumers.update", { pending: 1 });
				await expect(remove).toBeDisabled();
				edit.resolve();
				await awaitCacheKey("receiptItemConsumers.update", 1);
			},
			{ name: "balanced" },
		);
		await expect(
			row.getByText(`Paid ${money(consumed)} in total`),
		).toBeVisible();
		await expect(warning).toBeVisible();
		await expect(
			row.getByRole("button", { name: "Update debt for a peer" }),
		).not.toBeAttached();
		const actions = await api.getActions();
		expect(actions.filter(([, key]) => key === "debts.remove")).toEqual([]);
		await remove.click();
		await awaitCacheKey("debts.remove", { pending: 1, input: { id: debt.id } });
		await expect(remove).toBeDisabled();
		removal.resolve();
		await awaitCacheKey("debts.remove");
		await expect(warning).not.toBeAttached();
		await expect(row.filter({ has: icon("zero") })).toBeVisible();
		await expect(remove).not.toBeAttached();
		await expect(
			row.getByRole("button", { name: "Send debt to a peer" }),
		).not.toBeAttached();
	});

	test("Updates the peer debt after last payer removal", async ({
		api,
		checkBalanceChange,
		itemPayers,
		page,
		awaitCacheKey,
	}) => {
		api.mockFirst("receiptItemPayers.remove", undefined);
		await checkBalanceChange(
			payment,
			{ payer: "receiptOwner" },
			async ({ peer, item }) => {
				await itemPayers.click();
				await page
					.getByRole("option")
					.filter({ hasNotText: peer.name })
					.click();
				await awaitCacheKey("receiptItemPayers.remove", {
					success: 1,
					input: { itemId: item.id, peerId: peer.id },
				});
				await expect(itemPayers).not.toContainText(peer.name);
			},
		);
	});

	test("Updates the peer debt after consumer part", async ({
		api,
		checkBalanceChange,
		itemPart,
		card,
		awaitCacheKey,
	}) => {
		const peerPart = 3;
		api.mockFirst("receiptItemConsumers.update", undefined);
		await checkBalanceChange(payment, { peerPart }, async () => {
			await itemPart(
				payment.peerPart,
				payment.peerPart + payment.ownerPart,
			).click();
			const part = card.getByRole("textbox", { name: "Item consumer part" });
			await part.fill(String(peerPart));
			await part.press("Tab");
			await awaitCacheKey("receiptItemConsumers.update", 1);
			await expect(
				itemPart(peerPart, peerPart + payment.ownerPart),
			).toBeVisible();
		});
	});

	for (const [field, value] of [
		["price", 15],
		["quantity", 3],
	] as const) {
		test(`Updates the peer debt after item ${field}`, async ({
			api,
			checkBalanceChange,
			itemPrice,
			itemQuantity,
			awaitCacheKey,
		}) => {
			api.mockFirst("receiptItems.update", undefined);
			const input = { price: itemPrice, quantity: itemQuantity }[field];
			await checkBalanceChange(payment, { [field]: value }, async () => {
				await input.fill(String(value));
				await input.press("Tab");
				await awaitCacheKey("receiptItems.update", 1);
				await expect(input).toHaveValue(String(value));
			});
		});
	}
});

test.describe("Owner", () => {
	test("Collapsed and expanded participant shows consumption, payment and receipt-level payer", async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		participantPayerPart,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		const { receipt, peers, receiptItemsWithConsumers } = await mockReceipt({
			generateReceiptPayers: (opts) =>
				defaultGenerateReceiptPayers({
					...opts,
					peers: opts.peers,
					addSelf: true,
				}),
		});
		const [peer] = peers;
		assert.ok(peer);
		api.mockFirst("receiptItemConsumers.add", {
			createdAt: fixedTime,
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await expect(row).toContainText(peer.name);
		await row.getByTestId("user-avatar").click();
		for (const item of receiptItemsWithConsumers) {
			await expect(row).toContainText(item.name);
		}
		await snapshotQueries(async () => {
			await row.getByRole("button", { name: "+ payer" }).click();
			await awaitCacheKey("receiptItemConsumers.add", 1);
		});
		await expect(participantPayerPart(peer.name)).toHaveValue("1");
	});

	test("Owner removes a zero-balance non-consumer without confirmation", async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		removeParticipantButton,
		awaitCacheKey,
		snapshotQueries,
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
		api.mockFirst("receiptParticipants.remove", undefined);
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await expect(row).toBeVisible();
		await expect(row.getByRole("button").getByRole("button")).toHaveCount(0);
		await snapshotQueries(async () => {
			await row.locator(removeParticipantButton).press("Enter");
			await awaitCacheKey("receiptParticipants.remove", 1);
		});
		await expect(row).not.toBeAttached();
	});

	test("A nonzero-balance participant requires confirmation; cancel preserves the row", async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		removeParticipantButton,
		page,
		modal,
		awaitCacheKey,
		snapshotQueries,
	}) => {
		const { receipt, peers } = await mockReceipt();
		const [peer] = peers;
		assert.ok(peer);
		api.mockFirst("receiptParticipants.remove", undefined);
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		const remove = row.locator(removeParticipantButton);
		await remove.click();
		const confirmationModal = modal().filter({ hasText: "Are you sure?" });
		await expect(confirmationModal).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(row).toBeVisible();
		await snapshotQueries(async () => {
			await remove.click();
			await confirmationModal.getByRole("button", { name: "Yes" }).click();
			await awaitCacheKey("receiptParticipants.remove", 1);
		});
		await expect(row).not.toBeAttached();
	});

	test("Missing outgoing debt warns the owner without requesting a nonexistent debt", async ({
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		removeParticipantButton,
	}) => {
		const { receipt, peers } = await mockReceipt({ generateDebts: () => [] });
		const [peer] = peers;
		assert.ok(peer);
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await expect(row.getByTestId("participant-debt-warning")).toBeVisible();
		await row.getByRole("button", { expanded: false }).press("Tab");
		await expect(row.locator(removeParticipantButton)).toBeFocused();
	});

	for (const { name, map, warning, connected } of [
		{
			name: "mismatched outgoing debt",
			map: ourDesynced,
			warning: true,
			connected: false,
		},
		{
			name: "matching amount in a different currency",
			map: (debt: Debt) => ({
				...debt,
				currencyCode: debt.currencyCode === "USD" ? "EUR" : "USD",
			}),
			warning: true,
			connected: false,
		},
		{
			name: "connected peer missing reverse debt",
			map: theirNonExistent,
			warning: true,
			connected: true,
		},
		{
			name: "connected peer with mismatched reverse debt",
			map: theirDesynced,
			warning: true,
			connected: true,
		},
		{
			name: "unconnected peer missing reverse debt",
			map: theirNonExistent,
			warning: false,
			connected: false,
		},
	] as const) {
		test(`Owner debt warning: ${name}`, async ({
			mockReceipt,
			openReceipt,
			openParticipantsPicker,
			participantRow,
			faker,
		}) => {
			const { receipt, peers } = await mockReceipt({
				generatePeers: (opts) =>
					defaultGeneratePeers(opts).map((peer) => ({
						...peer,
						connectedUser: connected
							? { id: faker.string.uuid(), email: faker.internet.email() }
							: undefined,
					})),
				generateDebts: (opts) =>
					remapDebts(map)(defaultGenerateDebtsFromReceipt(opts)),
			});
			const [peer] = peers;
			assert.ok(peer);
			await openReceipt(receipt);
			await openParticipantsPicker();
			await expect(
				participantRow(peer.name).getByTestId("participant-debt-warning"),
			).toHaveCount(warning ? 1 : 0);
		});
	}

	test("Decrementing a fractional payer share stops at zero and removes the payer", async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		participantPayerPart,
		awaitCacheKey,
	}) => {
		const { receipt, selfName, selfPeerId } = await mockReceipt({
			generateReceiptPayers: (opts) =>
				defaultGenerateReceiptPayers({ ...opts, addSelf: true }).map(
					(payer) => ({ ...payer, part: 1.1 }),
				),
		});
		api.mockFirst("receiptItemConsumers.update", undefined);
		api.mockFirst("receiptItemConsumers.remove", undefined);
		await openReceipt(receipt);
		await openParticipantsPicker();
		const owner = participantRow(selfName);
		await owner.getByTestId("user-avatar").click();
		const down = owner.getByTestId("part-buttons-down");
		await down.click();
		await expect(participantPayerPart(selfName)).toHaveValue("0.1");
		await awaitCacheKey("receiptItemConsumers.update", {
			input: {
				itemId: receipt.id,
				peerId: selfPeerId,
				update: { type: "part", part: 0.1 },
			},
		});
		await down.click();
		await awaitCacheKey("receiptItemConsumers.remove", {
			input: { itemId: receipt.id, peerId: selfPeerId },
		});
		await expect(owner.getByRole("button", { name: "+ payer" })).toBeVisible();
	});

	test("Payer part autosaves on blur and zero immediately removes the receipt-level payer", async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRows,
		awaitCacheKey,
		snapshotQueries,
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
		api.mockFirst("receiptItemConsumers.update", undefined);
		api.mockFirst("receiptItemConsumers.remove", undefined);
		await openReceipt(receipt);
		await openParticipantsPicker();
		const owner = participantRows.first();
		await owner.getByTestId("user-avatar").click();
		const part = owner.getByRole("textbox", { name: "Item payer part" });
		await expect(part).toHaveValue("2");
		await snapshotQueries(async () => {
			await part.fill("3");
			await part.press("Tab");
			await awaitCacheKey("receiptItemConsumers.update", 1);
		});
		await snapshotQueries(
			async () => {
				await part.fill("0");
				await part.press("Tab");
				await awaitCacheKey("receiptItemConsumers.remove", 1);
			},
			{ name: "remove-payer" },
		);
		await expect(owner.getByRole("button", { name: "+ payer" })).toBeVisible();
	});
});

test.describe("Guest", () => {
	test("Viewers can inspect payments without controls to add or change payers", async ({
		api,
		mockItem,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		participantRole,
		participantPayerPart,
	}) => {
		const { receipt, peers } = await mockItem({ role: "viewer" });
		const [owner, other] = peers;
		assert.ok(owner && other);
		api.mockFirst("receipts.get", {
			...receipt,
			payers: [{ peerId: owner.id, part: 1, createdAt: receipt.createdAt }],
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		const payer = participantRow(owner.name);
		await payer.getByTestId("user-avatar").click();
		await expect(payer.getByText(/in total/)).toBeVisible();
		await expect(participantPayerPart(owner.name)).not.toBeAttached();
		await expect(payer.getByTestId("part-buttons")).not.toBeAttached();

		const nonPayer = participantRow(other.name);
		await nonPayer.getByTestId("user-avatar").click();
		await expect(participantRole(other.name)).toHaveAttribute(
			"data-disabled",
			"true",
		);
		await expect(
			nonPayer.getByRole("button", { name: "+ payer" }),
		).not.toBeAttached();
	});

	test("Editors can add receipt payers but cannot manage participants", async ({
		api,
		mockItem,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		participantRole,
		participantSuggestion,
		removeParticipantButton,
		participantPayerPart,
		awaitCacheKey,
	}) => {
		const { receipt, peers } = await mockItem({ role: "editor" });
		const [, other] = peers;
		assert.ok(other);
		api.mockFirst("receiptItemConsumers.add", {
			createdAt: fixedTime,
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(other.name);
		await row.getByTestId("user-avatar").click();
		await expect(participantRole(other.name)).toHaveAttribute(
			"data-disabled",
			"true",
		);
		await expect(participantSuggestion).not.toBeAttached();
		await expect(removeParticipantButton).not.toBeAttached();
		await row.getByRole("button", { name: "+ payer" }).click();
		await awaitCacheKey("receiptItemConsumers.add", {
			input: { itemId: receipt.id, peerId: other.id, part: 1 },
			success: 1,
		});
		await expect(participantPayerPart(other.name)).toBeEditable();
	});

	test("Guest sees the owner's default payment and a warning for their own missing debt", async ({
		faker,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
	}) => {
		const peers = defaultGeneratePeers({ faker, amount: 3 });
		const [owner, guest, ownerInGuestContacts] = peers;
		assert.ok(owner && guest && ownerInGuestContacts);
		const { receipt } = await mockReceipt({
			generatePeers: () => peers,
			generateReceiptParticipants: (opts) =>
				defaultGenerateReceiptParticipants({
					...opts,
					selfPeerId: owner.id,
					peers: [guest],
				}),
			generateReceiptItemsWithConsumers: (opts) =>
				defaultGenerateReceiptItemsWithConsumers(opts)
					.slice(0, 1)
					.map((item) => ({
						...item,
						price: 12,
						quantity: 1,
						consumers: item.consumers.map((consumer) => ({
							...consumer,
							part: 1,
						})),
					})),
			generateDebts: () => [],
			generateReceipt: (opts) => ({
				...defaultGenerateReceipt(opts),
				currencyCode: "USD",
				ownerPeerId: ownerInGuestContacts.id,
				selfPeerId: guest.id,
				debts: {
					direction: "incoming",
					id: undefined,
					hasMine: false,
					hasForeign: false,
				},
			}),
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		await expect(participantRow(owner.name)).toContainText("Paid $12.00");
		const selfRow = participantRow(guest.name);
		await expect(selfRow.getByTestId("participant-debt-warning")).toHaveText(
			"$6.00",
		);
		await expect(selfRow.getByText(/^Paid/)).not.toBeAttached();
	});

	test("Guest own debt compares against the negative participant balance", async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRows,
	}) => {
		let guestBalance: number | undefined = undefined;
		const { receipt, selfPeerId, receiptDebts } = await mockReceipt({
			generateReceiptParticipants: ({ selfPeerId: self, peers: allPeers }) => {
				const [owner, ...rest] = allPeers;
				assert.ok(owner);
				return [
					{
						peerId: owner.id,
						role: "owner" as const,
						createdAt: fixedTime,
					},
					...rest.map((peer) => ({
						peerId: peer.id,
						role: "editor" as const,
						createdAt: fixedTime,
					})),
					{
						peerId: self,
						role: "editor" as const,
						createdAt: fixedTime,
					},
				];
			},
			generateDebts: (opts) => {
				const [owner] = opts.participants;
				assert.ok(owner);
				const sums = getParticipantSums(
					opts.receiptBase.id,
					owner.peerId,
					opts.receiptItemsWithConsumers,
					opts.participants,
					opts.receiptPayers,
					opts.fromUnitToSubunit,
					opts.fromSubunitToUnit,
				);
				const selfSum = sums.find(({ peerId }) => peerId === opts.selfPeerId);
				assert.ok(selfSum);
				assert.ok(selfSum.balance !== 0);
				guestBalance = selfSum.balance;
				return [
					{
						id: opts.faker.string.uuid(),
						currencyCode: opts.receiptBase.currencyCode,
						receiptId: opts.receiptBase.id,
						peerId: opts.selfPeerId,
						timestamp: opts.receiptBase.issued,
						note: `Receipt "${opts.receiptBase.name}"`,
						amount: selfSum.balance,
						updatedAt: fixedTime,
						their: undefined,
					},
				];
			},
			generateReceipt: (opts) => {
				const [debt] = opts.receiptDebts;
				assert.ok(debt);
				return {
					...defaultGenerateReceipt(opts),
					ownerPeerId: opts.peers[0]?.id ?? opts.selfPeerId,
					debts: {
						direction: "incoming",
						id: debt.id,
						hasMine: true,
						hasForeign: false,
					},
				};
			},
		});
		assert.ok(receiptDebts[0]);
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
		expect(receipt.ownerPeerId).not.toBe(receipt.selfPeerId);
		expect(receiptDebts[0].amount).toBe(guestBalance);
		await openReceipt(receipt);
		await openParticipantsPicker();
		await expect(
			participantRows.last().getByTestId("participant-debt-warning"),
		).toBeVisible();
	});
});

test("Invalid payer part does not mutate", async ({
	api,
	mockReceipt,
	openReceipt,
	openParticipantsPicker,
	participantRows,
	snapshotQueries,
}) => {
	const { receipt } = await mockReceipt({
		generateReceiptPayers: (opts) =>
			defaultGenerateReceiptPayers({ ...opts, addSelf: true }).map((payer) => ({
				...payer,
				part: 2,
			})),
	});
	api.mockFirst("receiptItemConsumers.update", undefined);
	api.mockFirst("receiptItemConsumers.remove", undefined);
	await openReceipt(receipt);
	await openParticipantsPicker();
	const owner = participantRows.first();
	await owner.getByTestId("user-avatar").click();
	const part = owner.getByRole("textbox", { name: "Item payer part" });
	await expect(part).toHaveValue("2");
	await snapshotQueries(async () => {
		await part.fill("-1");
		await part.press("Tab");
		await expect(part).toHaveAttribute("aria-invalid", "true");
	});
	await expect(part).toHaveValue("-1");
});

test.describe("Mutations", () => {
	test('"receiptParticipants.update" mutation', async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		participantRole,
		page,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
	}) => {
		const { receipt, peers } = await mockReceipt();
		const [peer] = peers;
		assert.ok(peer);
		const pause = api.createPause();
		const mockErrorMessage = `Mock "receiptParticipants.update" error`;
		api.mockFirst("receiptParticipants.update", async () => {
			await pause.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		await participantRow(peer.name).getByTestId("user-avatar").click();
		await participantRole(peer.name).click();
		await snapshotQueries(
			async () => {
				await page
					.getByRole("option", { includeHidden: true })
					.filter({ visible: true, hasText: "Viewer" })
					.click();
				await awaitCacheKey("receiptParticipants.update", { pending: 1 });
			},
			{ name: "update-participant-pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptParticipants.update", { error: 1 });
				await verifyToastTexts(
					`Error updating participant: ${mockErrorMessage}`,
				);
			},
			{ name: "update-participant-error" },
		);
	});

	test('"receiptParticipants.remove" mutation', async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		removeParticipantButton,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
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
		const requestReceived = api.createPause();
		const pause = api.createPause();
		const mockErrorMessage = `Mock "receiptParticipants.remove" error`;
		api.mockFirst("receiptParticipants.remove", async () => {
			requestReceived.resolve();
			await pause.promise;
			throw new TRPCError({ code: "FORBIDDEN", message: mockErrorMessage });
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		await awaitCacheKey("peers.suggestTop", 1);
		const row = participantRow(peer.name);
		await expect(row).toBeVisible();
		await snapshotQueries(
			async () => {
				await row.locator(removeParticipantButton).click();
				await awaitCacheKey("receiptParticipants.remove", { pending: 1 });
				await requestReceived.promise;
				await expect(row).not.toBeAttached();
				await awaitCacheKey("peers.suggestTop", 2);
			},
			{ name: "remove-participant-pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptParticipants.remove", { error: 1 });
				await verifyToastTexts(
					`Error removing participant: ${mockErrorMessage}`,
				);
				await expect(row).toBeVisible();
			},
			{ name: "remove-participant-error" },
		);
	});

	test('"receiptItemConsumers.update" mutation', async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRows,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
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
		const mockErrorMessage = `Mock "receiptParticipants.update" error`;
		const requestReceived = api.createPause();
		const pause = api.createPause();
		api.mockFirst("receiptItemConsumers.update", async () => {
			requestReceived.resolve();
			await pause.promise;
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		const owner = participantRows.first();
		await owner.getByTestId("user-avatar").click();
		const part = owner.getByRole("textbox", { name: "Item payer part" });
		await snapshotQueries(
			async () => {
				await part.fill("3");
				await part.press("Tab");
				await awaitCacheKey("receiptItemConsumers.update", { pending: 1 });
				await requestReceived.promise;
				await expect(owner.getByLabel("Loading")).toBeVisible();
			},
			{ name: "update-payer-pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptItemConsumers.update", { error: 1 });
				await verifyToastTexts(mockErrorMessage);
			},
			{ name: "update-payer-error" },
		);
		await expect(part).toBeVisible();
		await expect(
			owner.getByRole("textbox", { name: "Item payer part" }),
		).toBeVisible();
	});

	test('"receiptItemConsumers.add" mutation', async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRow,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
	}) => {
		const { receipt, peers } = await mockReceipt();
		const [peer] = peers;
		assert.ok(peer);
		const mockErrorMessage = `Mock "receiptItemConsumers.add" error`;
		const pause = api.createPause();
		api.mockFirst("receiptItemConsumers.add", async () => {
			await pause.promise;
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		const row = participantRow(peer.name);
		await row.getByTestId("user-avatar").click();
		await snapshotQueries(
			async () => {
				await row.getByRole("button", { name: "+ payer" }).click();
				await awaitCacheKey("receiptItemConsumers.add", { pending: 1 });
			},
			{ name: "add-payer-pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptItemConsumers.add", { error: 1 });
				await verifyToastTexts(mockErrorMessage);
			},
			{ name: "add-payer-error" },
		);
	});

	test('"receiptItemConsumers.remove" mutation', async ({
		api,
		mockReceipt,
		openReceipt,
		openParticipantsPicker,
		participantRows,
		awaitCacheKey,
		snapshotQueries,
		verifyToastTexts,
	}) => {
		const { receipt } = await mockReceipt({
			generateReceiptPayers: (opts) =>
				defaultGenerateReceiptPayers({ ...opts, addSelf: true }),
		});
		const pause = api.createPause();
		const mockErrorMessage = `Mock "receiptItemConsumers.remove" error`;
		api.mockFirst("receiptItemConsumers.remove", async () => {
			await pause.promise;
			throw new TRPCError({
				code: "FORBIDDEN",
				message: mockErrorMessage,
			});
		});
		await openReceipt(receipt);
		await openParticipantsPicker();
		const owner = participantRows.first();
		await owner.getByTestId("user-avatar").click();
		const part = owner.getByRole("textbox", { name: "Item payer part" });
		await snapshotQueries(
			async () => {
				await part.fill("0");
				await part.press("Tab");
				await awaitCacheKey("receiptItemConsumers.remove", { pending: 1 });
			},
			{ name: "remove-payer-pending" },
		);
		await snapshotQueries(
			async () => {
				pause.resolve();
				await awaitCacheKey("receiptItemConsumers.remove", { error: 1 });
				await verifyToastTexts(mockErrorMessage);
			},
			{ name: "remove-payer-error" },
		);
	});
});
