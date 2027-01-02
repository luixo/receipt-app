import type { Debt, Receipt } from "~app/trpc-types";
import { MAX_DEBT_NOTE_LENGTH } from "~app/utils/validation";
import type { PeerId } from "~db/ids";

export const truncateGeneratedDebtNote = (note: string, ending = "…") => {
	const characters = Array.from(note);
	if (characters.length <= MAX_DEBT_NOTE_LENGTH) {
		return note;
	}
	const limit = MAX_DEBT_NOTE_LENGTH - Array.from(ending).length;
	return characters.slice(0, limit).join("") + ending;
};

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
	note: truncateGeneratedDebtNote(`Receipt "${receipt.name}"`, '…"'),
});

export const getReceiptDebtChanges = (
	receipt: Receipt,
	participants: ParticipantBalance[],
	debts: Debt[],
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
	const linkedIds = new Map(
		receipt.debts.debts.map(({ peerId, id }) => [peerId, id]),
	);
	const remaining = new Map<PeerId, Debt>();
	for (const debt of debts) {
		if (
			debt.peerId !== receipt.selfPeerId &&
			debt.receiptId === receipt.id &&
			linkedIds.get(debt.peerId) === debt.id
		) {
			remaining.set(debt.peerId, debt);
		}
	}
	for (const participant of participants) {
		const { peerId, balance } = participant;
		if (peerId === receipt.selfPeerId) {
			continue;
		}
		const debt = remaining.get(peerId);
		remaining.delete(peerId);
		if (!debt) {
			if (balance !== 0n && !linkedIds.has(peerId)) {
				toAdd.push(participant);
			}
		} else if (balance === 0n) {
			toRemove.push(debt);
		} else if (!areDebtsSynced(getReceiptDebt(receipt, balance), debt)) {
			toUpdate.push({ debt, balance });
		}
	}
	// Only linked debts for participants no longer on this receipt remain.
	toRemove.push(...remaining.values());
	return { toAdd, toUpdate, toRemove };
};
