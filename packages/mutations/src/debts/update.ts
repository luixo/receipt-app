import type { CurrencyCode } from "~app/utils/currency";
import { MAX_MINOR, absMinor, rescaleMinor } from "~app/utils/money";
import type { PeerId, ReceiptId } from "~db/ids";

import { updateRevert as updateRevertDebts } from "../cache/debts";
import type { UseContextedMutationOptions } from "../context";
import { mergeUpdaterResults } from "../utils";

import {
	applyUpdate,
	getRevert,
	updateReceiptWithOutcomingDebtId,
	updateUpdatedAt,
} from "./utils";

export const options: UseContextedMutationOptions<
	"debts.update",
	{
		currDebt: {
			peerId: PeerId;
			amount: bigint;
			currencyCode: CurrencyCode;
			receiptId?: ReceiptId;
		};
	}
> = {
	mutationKey: "debts.update",
	onMutate:
		(controllerContext, { currDebt }) =>
		(updateObject) => {
			const { update } = updateObject;
			const newCurrencyCode = update.currencyCode ?? currDebt.currencyCode;
			let newAmount = update.amount ?? currDebt.amount;
			if (update.currencyCode && update.amount === undefined) {
				const { value, loss } = rescaleMinor(
					currDebt.amount,
					currDebt.currencyCode,
					update.currencyCode,
				);
				if (loss || absMinor(value) > MAX_MINOR) {
					return mergeUpdaterResults();
				}
				newAmount = value;
			}
			const next = update.currencyCode
				? { ...update, amount: newAmount }
				: update;
			return updateRevertDebts(controllerContext, {
				getAll: (controller) =>
					mergeUpdaterResults(
						controller.update(
							currDebt.currencyCode,
							(sum) => sum - currDebt.amount,
							() => (sum) => sum + currDebt.amount,
						),
						controller.update(
							newCurrencyCode,
							(sum) => sum + newAmount,
							() => (sum) => sum - newAmount,
						),
					),
				getAllPeer: (controller) =>
					mergeUpdaterResults(
						controller.update(
							currDebt.peerId,
							currDebt.currencyCode,
							(sum) => sum - currDebt.amount,
							() => (sum) => sum + currDebt.amount,
						),
						controller.update(
							currDebt.peerId,
							newCurrencyCode,
							(sum) => sum + newAmount,
							() => (sum) => sum - newAmount,
						),
					),
				getPeersPaged: (controller) => controller.update(currDebt.peerId),
				getByPeerPaged: (controller) => {
					// Updating currency code or amount might change resolved list status
					if (update.currencyCode || update.amount) {
						controller.invalidate(currDebt.peerId, {
							filters: { showResolved: false },
						});
					}
					// Updating timestamp might change position in a list
					if (update.timestamp) {
						controller.invalidate(currDebt.peerId);
					}
					return undefined;
				},
				get: (controller) =>
					controller.update(
						updateObject.id,
						applyUpdate(next),
						getRevert(next),
					),
				getIntentions: undefined,
			});
		},
	onSuccess:
		(controllerContext, { currDebt }) =>
		(result, updateObject) => {
			if (currDebt.receiptId) {
				updateReceiptWithOutcomingDebtId(
					controllerContext,
					currDebt.receiptId,
					currDebt.peerId,
					updateObject.id,
				);
			}
			updateUpdatedAt(
				controllerContext,
				updateObject.id,
				result.updatedAt,
				result.reverseUpdated,
			);
		},
	mutateToastOptions:
		({ t }) =>
		(variablesSet) => ({
			text: t("toasts.updateDebt.mutate", {
				ns: "debts",
				debtsAmount: variablesSet.length,
			}),
		}),
	successToastOptions:
		({ t }) =>
		(resultSet) => ({
			text: t("toasts.updateDebt.success", {
				ns: "debts",
				debtsAmount: resultSet.length,
			}),
		}),
	errorToastOptions:
		({ t }) =>
		(errors) => ({
			text: t("toasts.updateDebt.error", {
				ns: "debts",
				debtsAmount: errors.length,
				errors,
			}),
		}),
};
