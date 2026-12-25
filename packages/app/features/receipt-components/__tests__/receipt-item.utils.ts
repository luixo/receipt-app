import type { Locator, Page } from "@playwright/test";
import assert from "node:assert";

import { test as base } from "~app/features/receipt/__tests__/utils";
import type {
	Peer,
	Receipt,
	ReceiptItem,
	ReceiptParticipant,
} from "~app/trpc-types";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import {
	defaultGenerateReceipt,
	defaultGenerateReceiptBase,
	defaultGenerateReceiptItems,
} from "~tests/frontend/generators/receipts";

type SetupOptions = {
	currencyCode?: Receipt["currencyCode"];
	consumers?: number;
	payers?: number;
	role?: "owner" | "editor" | "viewer";
};

type MockResult = {
	receipt: Receipt;
	item: ReceiptItem;
	participants: ReceiptParticipant[];
	peers: Peer[];
};

export const getItemCards = (page: Page) => page.getByTestId("receipt-item");
export const getItemNameInput = (scope: Locator | Page) =>
	scope.getByRole("textbox", { name: "Receipt item name" });
export const getItemPriceInput = (scope: Locator | Page) =>
	scope.getByRole("textbox", { name: "Receipt item price" });
export const getItemQuantityInput = (scope: Locator | Page) =>
	scope.getByRole("textbox", { name: "Receipt item quantity" });

type Fixtures = {
	mockItem: (options?: SetupOptions) => Promise<MockResult>;
	card: Locator;
	itemName: Locator;
	itemPrice: Locator;
	itemPriceField: Locator;
	itemQuantity: Locator;
	itemQuantityField: Locator;
	itemPayers: Locator;
	itemConsumers: Locator;
	itemPart: (part: number, total: number) => Locator;
	itemMenu: Locator;
};

export const test = base.extend<Fixtures>({
	card: ({ page }, use) => use(getItemCards(page)),
	itemName: ({ card }, use) => use(getItemNameInput(card)),
	itemPrice: ({ card }, use) => use(getItemPriceInput(card)),
	itemPriceField: ({ card, page }, use) =>
		use(
			card.getByTestId("input-wrapper").filter({
				has: getItemPriceInput(page),
			}),
		),
	itemQuantity: ({ card }, use) => use(getItemQuantityInput(card)),
	itemQuantityField: ({ card, page }, use) =>
		use(
			card.getByRole("group").filter({
				has: getItemQuantityInput(page),
			}),
		),
	itemPayers: ({ card }, use) =>
		use(card.getByRole("button", { name: "Choose a payer" })),
	itemConsumers: ({ card }, use) =>
		use(card.getByRole("button", { name: "Choose consumers" })),
	itemPart: ({ card }, use) =>
		use((part, total) =>
			card.getByRole("button", { name: `${part} / ${total}` }),
		),
	itemMenu: ({ card }, use) => use(card.getByTestId("receipt-item-menu")),
	mockItem: ({ api, mockReceipt }, use) =>
		use(
			async ({
				consumers = 2,
				payers = 0,
				role = "owner",
				currencyCode,
			} = {}) => {
				let ownerPeerId: string | undefined = undefined;
				const result = await mockReceipt({
					generateReceiptBase: (opts) => {
						const receipt = defaultGenerateReceiptBase(opts);
						return {
							...receipt,
							currencyCode: currencyCode ?? receipt.currencyCode,
						};
					},
					generatePeers: (opts) => {
						const peers = defaultGeneratePeers({ ...opts, amount: 2 });
						ownerPeerId = role === "owner" ? undefined : peers[0]?.id;
						return peers;
					},
					generateReceiptItems: (opts) =>
						defaultGenerateReceiptItems(opts)
							.slice(0, 1)
							.map((item) => ({
								...item,
								name: opts.faker.commerce.productName(),
								price: BigInt(opts.faker.number.int({ min: 1000, max: 2000 })),
								quantity: opts.faker.number.int({ min: 2, max: 4 }),
							})),
					generateReceiptParticipants: (opts) => {
						const receipt = { ownerPeerId: ownerPeerId ?? opts.selfPeerId };
						return [
							{
								peerId: opts.selfPeerId,
								role:
									receipt.ownerPeerId === opts.selfPeerId
										? ("owner" as const)
										: role,
								createdAt: Temporal.Now.zonedDateTimeISO(),
							},
							...opts.peers.map((peer) => ({
								peerId: peer.id,
								role:
									peer.id === receipt.ownerPeerId
										? ("owner" as const)
										: ("editor" as const),
								createdAt: Temporal.Now.zonedDateTimeISO(),
							})),
						];
					},
					generateReceipt: (opts) => {
						const receipt = defaultGenerateReceipt(opts);
						return role === "owner"
							? receipt
							: {
									...receipt,
									ownerPeerId: ownerPeerId ?? receipt.ownerPeerId,
									debts: {
										direction: "incoming" as const,
										id: undefined,
										hasMine: false as const,
										hasForeign: false as const,
									},
								};
					},
					generateReceiptItemsWithConsumers: ({ receiptItems, participants }) =>
						receiptItems.map((item) => ({
							...item,
							consumers: participants
								.slice(0, consumers)
								.map((participant) => ({
									peerId: participant.peerId,
									part: 1,
									createdAt: participant.createdAt,
								})),
							payers: participants.slice(1, 1 + payers).map((participant) => ({
								peerId: participant.peerId,
								part: 1,
								createdAt: participant.createdAt,
							})),
						})),
				});
				const [item] = result.receipt.items;
				assert.ok(item);
				if (role !== "owner") {
					const [ownerPeer] = result.peers;
					assert.ok(ownerPeer);
					api.mockFirst("peers.getForeign", ({ input, next }) =>
						input.id === result.selfPeerId
							? { ...ownerPeer, id: result.selfPeerId, name: "Self" }
							: next(),
					);
				}
				return {
					receipt: result.receipt,
					item,
					participants: result.participants,
					peers: result.peers,
				};
			},
		),
});
