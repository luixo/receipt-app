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

// A departed participant's debt needs review, not an automatic zero-balance removal.
export const getUnmatchedReceiptDebts = (receipt: Receipt) => {
	if (receipt.debts.direction !== "outcoming") {
		return [];
	}
	const participants = new Set(
		receipt.participants.map(({ peerId }) => peerId),
	);
	return receipt.debts.debts.filter(({ peerId }) => !participants.has(peerId));
};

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
