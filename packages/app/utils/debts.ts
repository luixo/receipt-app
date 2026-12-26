import type { Debt, Receipt } from "~app/trpc-types";
import type { PeerId } from "~db/ids";

type DebtPartial = Pick<Debt, "amount" | "currencyCode" | "timestamp">;

export const areDebtsSynced = (debt: DebtPartial, theirDebt: DebtPartial) =>
	debt.amount === theirDebt.amount &&
	debt.currencyCode === theirDebt.currencyCode &&
	Temporal.PlainDate.compare(debt.timestamp, theirDebt.timestamp) === 0;

export const getReceiptDebt = (receipt: Receipt, balance: bigint) => ({
	amount: balance,
	currencyCode: receipt.currencyCode,
	timestamp: receipt.issued,
	receiptId: receipt.id,
});

type ParticipantBalance = { peerId: PeerId; balance: bigint };

export const getNewReceiptDebt = (
	receipt: Receipt,
	{ peerId, balance }: ParticipantBalance,
) => ({
	...getReceiptDebt(receipt, balance),
	peerId,
	note: `Receipt "${receipt.name}"`,
});

export const getReceiptDebtChanges = (
	receipt: Receipt,
	participants: (ParticipantBalance & { currentDebt?: Debt })[],
) => {
	const toAdd: ParticipantBalance[] = [];
	const toUpdate: { debt: Debt; balance: bigint }[] = [];
	const toRemove: Debt[] = [];
	if (
		receipt.selfPeerId !== receipt.ownerPeerId ||
		receipt.debts.direction !== "outcoming"
	) {
		return { toAdd, toUpdate, toRemove };
	}
	for (const participant of participants) {
		const { peerId, balance, currentDebt } = participant;
		if (peerId === receipt.selfPeerId) {
			continue;
		}
		if (balance === 0n) {
			if (
				currentDebt?.receiptId === receipt.id &&
				currentDebt.peerId === peerId
			) {
				toRemove.push(currentDebt);
			}
		} else if (!currentDebt) {
			toAdd.push(participant);
		} else if (!areDebtsSynced(getReceiptDebt(receipt, balance), currentDebt)) {
			toUpdate.push({ debt: currentDebt, balance });
		}
	}
	return { toAdd, toUpdate, toRemove };
};
