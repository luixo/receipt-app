import { describe, expect, test } from "vitest";

import type { Debt, Receipt } from "~app/trpc-types";

import { getNewReceiptDebt, getReceiptDebtChanges } from "./debts";

const createdAt = Temporal.ZonedDateTime.from("2020-01-01T00:00Z[UTC]");
const receipt: Receipt = {
	id: "receipt",
	name: "Dinner",
	createdAt,
	issued: createdAt.toPlainDate(),
	currencyCode: "USD",
	ownerPeerId: "owner",
	selfPeerId: "owner",
	debts: { direction: "outcoming", debts: [] },
	items: [],
	payers: [],
	participants: [],
};

const debt = (peerId: string): Debt => ({
	id: `debt-${peerId}`,
	peerId,
	receiptId: receipt.id,
	amount: 5,
	currencyCode: receipt.currencyCode,
	timestamp: receipt.issued,
	updatedAt: createdAt,
	note: "",
});

describe("Receipt debt sync", () => {
	test("separates missing, outdated and settled debts", () => {
		const missing = { peerId: "payer", balance: -4 };
		const outdated = debt("consumer");
		const settled = debt("settled");
		const changes = getReceiptDebtChanges(receipt, [
			{ peerId: "owner", balance: 2 },
			{ peerId: "empty", balance: 0 },
			{ peerId: "synced", balance: 5, currentDebt: debt("synced") },
			missing,
			{ peerId: outdated.peerId, balance: 3, currentDebt: outdated },
			{ peerId: settled.peerId, balance: 0, currentDebt: settled },
		]);
		expect(changes).toStrictEqual({
			toAdd: [missing],
			toUpdate: [{ debt: outdated, balance: 3 }],
			toRemove: [settled],
		});
		expect(getNewReceiptDebt(receipt, missing)).toStrictEqual({
			peerId: "payer",
			amount: -4,
			currencyCode: "USD",
			timestamp: receipt.issued,
			receiptId: receipt.id,
			note: 'Receipt "Dinner"',
		});
	});

	test("zero balances only remove the owner's debt for this receipt and peer", () => {
		const participant = {
			peerId: "peer",
			balance: 0,
			currentDebt: debt("peer"),
		};
		const guest = { ...receipt, selfPeerId: "guest" };
		expect(getReceiptDebtChanges(guest, [participant]).toRemove).toStrictEqual(
			[],
		);
		const changes = getReceiptDebtChanges(receipt, [
			{ ...participant, peerId: "other" },
			{
				...participant,
				currentDebt: { ...participant.currentDebt, receiptId: "other" },
			},
		]);
		expect(changes.toRemove).toStrictEqual([]);
	});
});
