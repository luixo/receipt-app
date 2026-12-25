import type { TRPCMutationInput } from "~app/trpc";
import type { Receipt } from "~app/trpc-types";
import { rescaleItems } from "~app/utils/money";

import { updateRevert as updateRevertReceipts } from "../cache/receipts";
import type { UseContextedMutationOptions } from "../context";
import type { SnapshotFn, UpdateFn } from "../types";

const applyUpdate =
	(update: TRPCMutationInput<"receipts.update">["update"]): UpdateFn<Receipt> =>
	(item) => {
		switch (update.type) {
			case "name":
				return { ...item, name: update.name };
			case "issued":
				return { ...item, issued: update.issued };
			case "currencyCode": {
				const items = rescaleItems(
					item.items,
					item.currencyCode,
					update.currencyCode,
				);
				return items
					? { ...item, items, currencyCode: update.currencyCode }
					: item;
			}
		}
	};

const getRevert =
	(
		update: TRPCMutationInput<"receipts.update">["update"],
	): SnapshotFn<Receipt> =>
	(snapshot) =>
	(receipt) => {
		switch (update.type) {
			case "name":
				return { ...receipt, name: snapshot.name };
			case "issued":
				return { ...receipt, issued: snapshot.issued };
			case "currencyCode":
				// Reverse only the rescale, keeping any concurrent item changes.
				return applyUpdate({
					type: "currencyCode",
					currencyCode: snapshot.currencyCode,
				})(receipt);
		}
	};

export const options: UseContextedMutationOptions<"receipts.update"> = {
	mutationKey: "receipts.update",
	onMutate: (controllerContext) => (updateObject) =>
		updateRevertReceipts(controllerContext, {
			get: (controller) =>
				controller.update(
					updateObject.id,
					applyUpdate(updateObject.update),
					getRevert(updateObject.update),
				),
			getPaged: undefined,
		}),
	errorToastOptions:
		({ t }) =>
		(errors) => ({
			text: t("toasts.updateReceipt.error", {
				ns: "receipts",
				receiptsCount: errors.length,
				errors,
			}),
		}),
};
