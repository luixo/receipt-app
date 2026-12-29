import { skipToken, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { pick } from "remeda";

import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useParticipantsWithDebts } from "~app/hooks/use-participants";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { Receipt } from "~app/trpc-types";
import {
	getNewReceiptDebt,
	getReceiptDebt,
	getReceiptDebtChanges,
	getUnmatchedReceiptDebts,
} from "~app/utils/debts";
import { useTRPC } from "~app/utils/trpc";
import { debtAmountSchema } from "~app/utils/validation";
import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { Tooltip } from "~components/tooltip";
import { options as debtsAddOptions } from "~mutations/debts/add";
import { options as debtsRemoveOptions } from "~mutations/debts/remove";
import { options as debtsUpdateOptions } from "~mutations/debts/update";

import { useReceiptDebtSyncState } from "./hooks";

export const InvalidDebtAmountButton = () => {
	const { t } = useTranslation("receipts");
	const message = t("receipt.syncButton.invalidAmount");
	return (
		<Tooltip content={message} placement="bottom end">
			<Button title={message} variant="danger-soft" isDisabled isIconOnly>
				<Icon name="unsync" className="size-icon" />
			</Button>
		</Tooltip>
	);
};

type Props = {
	receipt: Receipt;
	isPending: boolean;
};

export const ReceiptSyncButton = suspendedFallback<Props>(
	({ receipt, isPending }) => {
		const { t } = useTranslation(["receipts", "debts"]);
		const trpc = useTRPC();
		const participants = useParticipantsWithDebts(receipt);
		const { toAdd, toUpdate, toRemove } = getReceiptDebtChanges(
			receipt,
			participants,
		);
		const { isPending: isPropagating, hasPendingEdits } =
			useReceiptDebtSyncState(receipt);

		const { mutate: addDebt } = useMutation(
			trpc.debts.add.mutationOptions(useTrpcMutationOptions(debtsAddOptions)),
		);
		const { mutate: updateDebt } = useMutation(
			trpc.debts.update.mutationOptions(
				useTrpcMutationOptions(debtsUpdateOptions, {
					context: ({ id }) => {
						const current = toUpdate.find(({ debt }) => debt.id === id);
						if (!current) {
							return skipToken;
						}
						// The receipt already links this debt, so skip reattaching it on success.
						return {
							currDebt: pick(current.debt, [
								"peerId",
								"amount",
								"currencyCode",
							]),
						};
					},
				}),
			),
		);
		const { mutateAsync: removeDebt } = useMutation(
			trpc.debts.remove.mutationOptions(
				useTrpcMutationOptions(debtsRemoveOptions, {
					context: ({ id }) => {
						const debt = toRemove.find((current) => current.id === id);
						return debt ? { debt } : skipToken;
					},
				}),
			),
		);

		// Check the whole batch before even the first removal.
		if (
			[...toAdd, ...toUpdate].some(
				({ balance }) => !debtAmountSchema.safeParse(balance).success,
			)
		) {
			return <InvalidDebtAmountButton />;
		}

		const syncDebts = async () => {
			const removals = await Promise.allSettled(
				toRemove.map(({ id }) => removeDebt({ id })),
			);
			if (removals.some(({ status }) => status === "rejected")) {
				return;
			}
			for (const participant of toAdd) {
				addDebt(getNewReceiptDebt(receipt, participant));
			}
			for (const { debt, balance } of toUpdate) {
				updateDebt({ id: debt.id, update: getReceiptDebt(receipt, balance) });
			}
		};

		const emptyItemsAmount = receipt.items.filter(
			(item) => item.consumers.length === 0,
		).length;
		const hasChanges = toUpdate.length !== 0 || toRemove.length !== 0;
		if (
			!hasChanges &&
			toAdd.length === 0 &&
			getUnmatchedReceiptDebts(receipt).length !== 0
		) {
			return null;
		}
		const button =
			hasChanges || toAdd.length !== 0 ? (
				<Button
					variant="secondary"
					title={
						hasChanges
							? t("receipt.syncButton.update")
							: t("receipt.syncButton.propagate")
					}
					isPending={isPropagating}
					isDisabled={
						isPropagating ||
						emptyItemsAmount !== 0 ||
						isPending ||
						hasPendingEdits
					}
					onPress={() => {
						void syncDebts();
					}}
					isIconOnly
				>
					<Icon name={hasChanges ? "sync" : "send"} className="size-icon" />
				</Button>
			) : (
				<Button
					variant="outline"
					title={t("receipt.syncButton.synced")}
					isDisabled
					isIconOnly
				>
					{emptyItemsAmount === 0 ? (
						<Icon name="sync" className="size-icon" />
					) : (
						<Icon name="unsync" className="size-icon" />
					)}
				</Button>
			);

		if (emptyItemsAmount === 0) {
			return button;
		}
		return (
			<Tooltip
				content={t("receipt.syncButton.emptyItemsWarning", {
					count: emptyItemsAmount,
				})}
				placement="bottom end"
				skipMobile
			>
				{button}
			</Tooltip>
		);
	},
	<Button variant="outline" isDisabled isIconOnly>
		<Icon name="sync" className="size-icon" />
	</Button>,
);
