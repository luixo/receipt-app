import type { Locator } from "@playwright/test";
import { mergeTests } from "@playwright/test";
import assert from "node:assert";

import type { Debt, Peer, Receipt, ReceiptItem } from "~app/trpc-types";
import { formatCurrency } from "~app/utils/currency";
import { fixedTime, localSettings } from "~tests/frontend/consts";
import { expect } from "~tests/frontend/fixtures";
import type { GenerateDebtsFromReceipt } from "~tests/frontend/generators/debts";
import { defaultGeneratePeers } from "~tests/frontend/generators/peers";
import {
	defaultGenerateReceiptBase,
	defaultGenerateReceiptItems,
	defaultGenerateReceiptPayers,
} from "~tests/frontend/generators/receipts";

import { test as itemTest } from "./receipt-item.utils";
import { test as participantTest } from "./utils";

type Payment = {
	price: number;
	quantity: number;
	peerPart: number;
	ownerPart: number;
	payer: "peer" | "receiptOwner";
};

type PaidItem = {
	selfName: string;
	receipt: Receipt;
	item: ReceiptItem;
	peer: Pick<Peer, "id" | "name">;
	debt: Debt;
};

type Fixtures = {
	removeParticipantButton: Locator;
	participantMask: (row: Locator) => Locator[];
	mockPaidItem: (
		payment: Payment & { generateDebts?: GenerateDebtsFromReceipt },
	) => Promise<PaidItem>;
	checkBalanceChange: (
		before: Payment,
		change: Partial<Payment>,
		edit: (data: PaidItem) => Promise<void>,
	) => Promise<void>;
};

export const test = mergeTests(itemTest, participantTest).extend<Fixtures>({
	removeParticipantButton: ({ page }, use) =>
		use(page.getByRole("button", { name: "Remove participant", exact: true })),
	participantMask: ({ removeParticipantButton }, use) =>
		use((row) => [
			row.getByTestId("user-avatar"),
			row.locator(removeParticipantButton),
			row.getByRole("button", { name: "Pick role" }),
		]),
	mockPaidItem: ({ mockReceipt }, use) =>
		use(
			async ({
				payer,
				price,
				quantity,
				peerPart,
				ownerPart,
				generateDebts,
			}) => {
				const { receipt, peers, receiptDebts, selfName } = await mockReceipt({
					generateDebts,
					generatePeers: (opts) => defaultGeneratePeers({ ...opts, amount: 1 }),
					generateReceiptBase: (opts) => ({
						...defaultGenerateReceiptBase(opts),
						currencyCode: "USD",
					}),
					generateReceiptItems: (opts) =>
						defaultGenerateReceiptItems(opts)
							.slice(0, 1)
							.map((item) => ({
								...item,
								price: BigInt(price * 100),
								quantity,
							})),
					generateReceiptPayers: (opts) =>
						defaultGenerateReceiptPayers({
							...opts,
							addSelf: payer === "receiptOwner",
						}),
					generateReceiptItemsWithConsumers: ({
						receiptItems,
						participants,
					}) => {
						const [consumer, owner] = participants;
						assert.ok(consumer && owner);
						const share = (
							{ peerId, createdAt }: typeof consumer,
							part: number,
						) => ({ peerId, createdAt, part });
						return receiptItems.map((item) => ({
							...item,
							consumers: [share(consumer, peerPart), share(owner, ownerPart)],
							payers: payer === "peer" ? [share(consumer, 1)] : [],
						}));
					},
				});
				const [peer] = peers;
				const [item] = receipt.items;
				const [debt] = receiptDebts;
				assert.ok(peer && item && debt);
				return { receipt, item, peer, debt, selfName };
			},
		),
	checkBalanceChange: (
		{
			api,
			page,
			mockPaidItem,
			openReceipt,
			itemPayers,
			openParticipantsPicker,
			participantRow,
			participantRows,
			awaitCacheKey,
			snapshotQueries,
		},
		use,
	) =>
		use(async (before, change, edit) => {
			const data = await mockPaidItem(before);
			const { receipt, peer, item, debt } = data;
			const { price, quantity, peerPart, ownerPart, payer } = {
				...before,
				...change,
			};
			const total = price * quantity;
			const consumed = (total * peerPart) / (peerPart + ownerPart);
			const paid = payer === "peer" ? total : 0;
			const balance = consumed - paid;
			const money = (value: number) =>
				formatCurrency(
					localSettings.locale,
					receipt.currencyCode,
					BigInt(value * 100),
				);
			api.mockFirst("debts.update", {
				updatedAt: fixedTime,
				reverseUpdated: false,
			});
			await openReceipt(receipt);
			await awaitCacheKey("debts.get", { input: { id: debt.id } });
			await snapshotQueries(() => edit(data));
			await expect(itemPayers).toHaveText(paid ? peer.name : data.selfName);
			await openParticipantsPicker();
			const row = participantRow(peer.name);
			const warning = row.getByTestId("participant-debt-warning");
			await expect(warning).toHaveText(money(consumed));
			await expect(row.getByText(/^Paid/)).toHaveText(
				paid ? [`Paid ${money(paid)}`] : [],
			);
			await expect(participantRows.first().getByText(/^Paid/)).toHaveText(
				paid ? [] : [`Paid ${money(total)}`],
			);
			await warning.hover();
			await expect(page.getByRole("tooltip")).toHaveText(
				`Our debt is currently "${formatCurrency(localSettings.locale, debt.currencyCode, debt.amount)}", but it should be "${money(balance)}" according to the receipt.`,
			);
			await row.getByTestId("user-avatar").click();
			await expect(
				row.getByText(`${item.name} - ${money(consumed)}`),
			).toBeVisible();
			await snapshotQueries(
				async () => {
					await row
						.getByRole("button", { name: "Update debt for a peer" })
						.click();
					await awaitCacheKey("debts.update", 1);
				},
				{ name: "debt" },
			);
			await expect(warning).not.toBeAttached();
		}),
});
