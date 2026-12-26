import { skipToken, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { pick } from "remeda";

import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useParticipantsWithDebts } from "~app/hooks/use-participants";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTrpcMutationStates } from "~app/hooks/use-trpc-mutation-state";
import type { Receipt } from "~app/trpc-types";
import {
	getNewReceiptDebt,
	getReceiptDebt,
	getReceiptDebtChanges,
} from "~app/utils/debts";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { Tooltip } from "~components/tooltip";
import { options as debtsAddOptions } from "~mutations/debts/add";
import { options as debtsUpdateOptions } from "~mutations/debts/update";

type Props = {
	receipt: Receipt;
	isPending: boolean;
};

export const ReceiptSyncButton = suspendedFallback<Props>(
	({ receipt, isPending }) => {
		const { t } = useTranslation(["receipts", "debts"]);
		const trpc = useTRPC();
		const participants = useParticipantsWithDebts(receipt);
		const { toAdd, toUpdate } = getReceiptDebtChanges(receipt, participants);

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
		const adding = useTrpcMutationStates<"debts.add">(
			trpc.debts.add.mutationKey(),
			({ receiptId }, mutation) =>
				receiptId === receipt.id && mutation.state.status === "pending",
		);
		const updating = useTrpcMutationStates<"debts.update">(
			trpc.debts.update.mutationKey(),
			({ update }, mutation) =>
				update.receiptId === receipt.id && mutation.state.status === "pending",
		);
		const isPropagating = adding.length !== 0 || updating.length !== 0;

		const syncDebts = () => {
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
		const hasChanges = toUpdate.length !== 0;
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
					isDisabled={isPropagating || emptyItemsAmount !== 0 || isPending}
					onPress={syncDebts}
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
