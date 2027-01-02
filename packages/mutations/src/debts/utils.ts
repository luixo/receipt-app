import type { TRPCMutationInput } from "~app/trpc";
import type { Debt } from "~app/trpc-types";
import { rescaleMinor } from "~app/utils/money";
import type { DebtId, PeerId, ReceiptId } from "~db/ids";

import { update as updateDebts } from "../cache/debts";
import { update as updateReceipts } from "../cache/receipts";
import type { ControllerContext, SnapshotFn, UpdateFn } from "../types";

type DebtUpdateObject = TRPCMutationInput<"debts.update">["update"];

const isUpdateSyncable = (update: DebtUpdateObject) =>
	update.amount !== undefined ||
	update.timestamp !== undefined ||
	update.currencyCode !== undefined;

export const applyUpdate =
	(update: DebtUpdateObject): UpdateFn<Debt> =>
	(debt) => {
		const nextDebt = { ...debt };
		if (update.amount !== undefined) {
			nextDebt.amount = update.amount;
		}
		if (update.timestamp !== undefined) {
			nextDebt.timestamp = update.timestamp;
		}
		if (update.currencyCode !== undefined) {
			nextDebt.currencyCode = update.currencyCode;
		}
		if (update.note !== undefined) {
			nextDebt.note = update.note;
		}
		const updateSyncable = isUpdateSyncable(update);
		if (updateSyncable) {
			nextDebt.updatedAt = Temporal.Now.zonedDateTimeISO();
		}
		return nextDebt;
	};

export const getRevert =
	(update: DebtUpdateObject): SnapshotFn<Debt> =>
	(snapshot) =>
	(debt) => {
		const revertDebt = { ...debt };
		if (update.amount !== undefined) {
			revertDebt.amount = snapshot.amount;
		}
		if (update.timestamp !== undefined) {
			revertDebt.timestamp = snapshot.timestamp;
		}
		if (update.currencyCode !== undefined) {
			revertDebt.currencyCode = snapshot.currencyCode;
		}
		if (update.note !== undefined) {
			revertDebt.note = snapshot.note;
		}
		const wasUpdateSyncable = isUpdateSyncable(update);
		if (wasUpdateSyncable) {
			revertDebt.updatedAt = snapshot.updatedAt;
		}
		return revertDebt;
	};

export const updateReceiptWithOutcomingDebtId = (
	controllerContext: ControllerContext,
	receiptId: ReceiptId,
	peerId: PeerId,
	debtId: DebtId,
) => {
	updateReceipts(controllerContext, {
		get: (controller) => {
			controller.update(receiptId, (receipt) => ({
				...receipt,
				debts: {
					direction: "outcoming",
					debts:
						receipt.debts.direction === "outcoming"
							? receipt.debts.debts.some((debt) => debt.id === debtId)
								? receipt.debts.debts
								: [...receipt.debts.debts, { id: debtId, peerId }]
							: [{ id: debtId, peerId }],
				},
			}));
		},
		getPaged: undefined,
	});
};

export const updateUpdatedAt = (
	controllerContext: ControllerContext,
	{ id, update }: TRPCMutationInput<"debts.update">,
	updatedAt: Temporal.ZonedDateTime | undefined,
	reverseUpdated: boolean | undefined,
) => {
	updateDebts(controllerContext, {
		getAll: undefined,
		getAllPeer: undefined,
		getPeersPaged: undefined,
		getByPeerPaged: undefined,
		get: (controller) => {
			controller.update(id, (debt) => {
				const their = debt.their ?? debt;
				const currencyCode = update.currencyCode ?? their.currencyCode;
				return {
					...debt,
					updatedAt: updatedAt || debt.updatedAt,
					their: reverseUpdated
						? {
								amount:
									update.amount ??
									rescaleMinor(their.amount, their.currencyCode, currencyCode),
								currencyCode,
								timestamp: update.timestamp ?? their.timestamp,
								updatedAt: updatedAt || debt.updatedAt,
							}
						: debt.their,
				};
			});
		},
		getIntentions: (controller) => {
			// It seems like it doesn't work
			// because whenever we update lockedTimestmap it is more fresh than counteryparty's
			// hence we never get intentions actually updated here
			controller.invalidate();
		},
	});
};
