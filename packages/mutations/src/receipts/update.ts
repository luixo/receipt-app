import type { TRPCMutationInput } from "~app/trpc";
import type { Receipt } from "~app/trpc-types";
import { rescaleMinor } from "~app/utils/money";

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
			case "currencyCode":
				return {
					...item,
					currencyCode: update.currencyCode,
					items: item.items.map((line) => ({
						...line,
						price: rescaleMinor(
							line.price,
							item.currencyCode,
							update.currencyCode,
						),
					})),
				};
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
			case "currencyCode": {
				// Rounding is irreversible.
				const from = receipt.currencyCode;
				const to = snapshot.currencyCode;
				const prices = new Map(
					snapshot.items.map(({ id, price }) => [id, price]),
				);
				return {
					...receipt,
					currencyCode: to,
					items: receipt.items.map((item) => {
						const original = prices.get(item.id);
						const unchanged =
							original !== undefined &&
							item.price === rescaleMinor(original, to, from);
						return {
							...item,
							price: unchanged ? original : rescaleMinor(item.price, from, to),
						};
					}),
				};
			}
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
