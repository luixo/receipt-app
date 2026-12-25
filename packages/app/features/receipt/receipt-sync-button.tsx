import React from "react";

import { skipToken, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useParticipantsWithDebts } from "~app/hooks/use-participants";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTrpcMutationStates } from "~app/hooks/use-trpc-mutation-state";
import type { Receipt } from "~app/trpc-types";
import { isDebtInSyncWithReceipt } from "~app/utils/debts";
import { MAX_MINOR, absMinor } from "~app/utils/money";
import { getReceiptDebtName } from "~app/utils/receipt";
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
		const { syncableParticipants } = useParticipantsWithDebts(receipt);
		const ourDebtsParticipants = React.useMemo(
			() =>
				syncableParticipants.map(({ balance, currentDebt, peerId }) => {
					const ourDebt = currentDebt?.our;
					if (!ourDebt) {
						return { sum: balance, peerId };
					}
					return {
						sum: balance,
						debt: { ...ourDebt, id: currentDebt.id },
						peerId,
					};
				}),
			[syncableParticipants],
		);
		// Debts that are already created
		const createdParticipants = React.useMemo(
			() =>
				ourDebtsParticipants.filter(
					(
						participant,
					): participant is Extract<
						typeof participant,
						{ debt: NonNullable<object> }
					> => Boolean(participant.debt),
				),
			[ourDebtsParticipants],
		);
		// Debts not created yet
		const nonCreatedParticipants = React.useMemo(
			() =>
				ourDebtsParticipants.filter(
					(participant) =>
						!createdParticipants.includes(
							participant as (typeof createdParticipants)[number],
						),
				),
			[ourDebtsParticipants, createdParticipants],
		);
		// Debts being de-synced from the receipt
		const desyncedParticipants = React.useMemo(
			() =>
				createdParticipants.filter(
					({ sum, debt }) =>
						!isDebtInSyncWithReceipt({ ...receipt, participantSum: sum }, debt),
				),
			[createdParticipants, receipt],
		);

		const { mutate: addDebt } = useMutation(
			trpc.debts.add.mutationOptions(useTrpcMutationOptions(debtsAddOptions)),
		);
		const { mutate: updateDebt } = useMutation(
			trpc.debts.update.mutationOptions(
				useTrpcMutationOptions(debtsUpdateOptions, {
					context: ({ id }) => {
						const participant = desyncedParticipants.find(
							({ debt }) => debt.id === id,
						);
						return participant
							? {
									currDebt: { ...participant.debt, peerId: participant.peerId },
								}
							: skipToken;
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

		const propagateDebts = React.useCallback(() => {
			for (const participant of nonCreatedParticipants) {
				addDebt({
					note: getReceiptDebtName(receipt.name),
					currencyCode: receipt.currencyCode,
					peerId: participant.peerId,
					amount: participant.sum,
					timestamp: receipt.issued,
					receiptId: receipt.id,
				});
			}
			for (const participant of desyncedParticipants) {
				updateDebt({
					id: participant.debt.id,
					update: {
						amount: participant.sum,
						currencyCode: receipt.currencyCode,
						timestamp: receipt.issued,
						receiptId: receipt.id,
					},
				});
			}
		}, [
			nonCreatedParticipants,
			desyncedParticipants,
			addDebt,
			receipt.name,
			receipt.currencyCode,
			receipt.issued,
			receipt.id,
			updateDebt,
		]);

		const emptyItemsAmount = receipt.items.filter(
			(item) => item.consumers.length === 0,
		).length;
		const hasDesyncedParticipants = desyncedParticipants.length !== 0;
		const hasNonCreatedParticipants = nonCreatedParticipants.length !== 0;
		const exceedsLimit = [
			...nonCreatedParticipants,
			...desyncedParticipants,
		].some(({ sum }) => absMinor(sum) > MAX_MINOR);
		const button =
			hasDesyncedParticipants || hasNonCreatedParticipants ? (
				<Button
					variant="secondary"
					title={
						hasDesyncedParticipants
							? t("receipt.syncButton.update")
							: t("receipt.syncButton.propagate")
					}
					isPending={isPropagating}
					isDisabled={
						exceedsLimit || isPropagating || emptyItemsAmount !== 0 || isPending
					}
					onPress={propagateDebts}
					isIconOnly
				>
					{hasDesyncedParticipants ? (
						<Icon name="sync" className="size-6" />
					) : (
						<Icon name="send" className="size-6" />
					)}
				</Button>
			) : (
				<Button
					variant="outline"
					title={t("receipt.syncButton.synced")}
					isDisabled
					isIconOnly
				>
					{emptyItemsAmount === 0 ? (
						<Icon name="sync" className="size-6" />
					) : (
						<Icon name="unsync" className="size-6" />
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
		<Icon name="sync" className="size-6" />
	</Button>,
);
