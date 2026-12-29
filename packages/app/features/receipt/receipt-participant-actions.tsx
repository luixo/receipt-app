import type React from "react";

import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { DebtSyncStatus } from "~app/components/app/debt-sync-status";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useReceiptContext } from "~app/features/receipt-components/context";
import type { Participant } from "~app/hooks/use-participants";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { Receipt } from "~app/trpc-types";
import {
	areDebtsSynced,
	getNewReceiptDebt,
	getReceiptDebt,
} from "~app/utils/debts";
import { useTRPC } from "~app/utils/trpc";
import { debtAmountSchema } from "~app/utils/validation";
import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { View } from "~components/view";
import type { DebtId } from "~db/ids";
import { options as debtsAddOptions } from "~mutations/debts/add";
import { options as debtsRemoveOptions } from "~mutations/debts/remove";
import { options as debtsUpdateOptions } from "~mutations/debts/update";

import { useReceiptDebtSyncState } from "./hooks";
import { InvalidDebtAmountButton } from "./receipt-sync-button";

type Props = {
	receipt: Receipt;
	participant: Participant;
	outcomingDebtId?: DebtId;
};

const useParticipantSyncState = (receipt: Receipt, debtId?: DebtId) => {
	const { receiptDisabled: isDeleting } = useReceiptContext();
	const receiptDisabled =
		isDeleting || receipt.items.some((item) => item.consumers.length === 0);
	const sync = useReceiptDebtSyncState(receipt, debtId);
	return {
		isPending: sync.isPending,
		isDisabled: receiptDisabled || sync.hasPendingEdits,
	};
};

const ReceiptParticipantNoDebtAction: React.FC<
	Omit<Props, "outcomingDebtId">
> = ({ receipt, participant }) => {
	const { t } = useTranslation(["receipts", "debts"]);
	const trpc = useTRPC();
	const { isDisabled, isPending } = useParticipantSyncState(receipt);
	const addMutation = useMutation(
		trpc.debts.add.mutationOptions(useTrpcMutationOptions(debtsAddOptions)),
	);

	return (
		<Button
			title={t("participants.actions.sendButton")}
			isPending={addMutation.isPending}
			isDisabled={isDisabled || isPending}
			isIconOnly
			onPress={() =>
				addMutation.mutate(getNewReceiptDebt(receipt, participant))
			}
		>
			<Icon name="send" className="size-icon" />
		</Button>
	);
};

const ReceiptParticipantDebtActions = suspendedFallback<
	Omit<Props, "outcomingDebtId"> & {
		outcomingDebtId: DebtId;
	}
>(
	({ receipt, participant, outcomingDebtId }) => {
		const { t } = useTranslation(["receipts", "debts"]);
		const trpc = useTRPC();
		const { data: participantDebt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: outcomingDebtId }),
		);
		const { isPending, isDisabled } = useParticipantSyncState(
			receipt,
			outcomingDebtId,
		);
		const updateMutation = useMutation(
			trpc.debts.update.mutationOptions(
				useTrpcMutationOptions(debtsUpdateOptions, {
					context: { currDebt: participantDebt },
				}),
			),
		);
		const removeMutation = useMutation(
			trpc.debts.remove.mutationOptions(
				useTrpcMutationOptions(debtsRemoveOptions, {
					context: { debt: participantDebt },
				}),
			),
		);

		if (participant.balance === 0n) {
			if (!participantDebt.their) {
				return null;
			}
			return (
				<Button
					variant="danger"
					title={t("participants.actions.removeButton")}
					isPending={isPending}
					isDisabled={
						isDisabled ||
						isPending ||
						participantDebt.receiptId !== receipt.id ||
						participantDebt.peerId !== participant.peerId
					}
					isIconOnly
					onPress={() => removeMutation.mutate({ id: outcomingDebtId })}
				>
					<Icon name="trash" className="size-icon" />
				</Button>
			);
		}
		const expectedDebt = getReceiptDebt(receipt, participant.balance);
		return (
			<View className="flex flex-row items-center gap-sm empty:hidden">
				{areDebtsSynced(expectedDebt, participantDebt) ? (
					<DebtSyncStatus
						debt={participantDebt}
						theirDebt={participantDebt.their}
						size="lg"
					/>
				) : (
					<Button
						title={t("participants.actions.updateButton")}
						isPending={isPending}
						isDisabled={isDisabled || isPending}
						isIconOnly
						onPress={() =>
							updateMutation.mutate({
								id: outcomingDebtId,
								update: expectedDebt,
							})
						}
					>
						<Icon name="sync" className="size-icon" />
					</Button>
				)}
			</View>
		);
	},
	<Icon name="sync" className="size-icon-xl" />,
);

export const ReceiptParticipantActions: React.FC<Props> = ({
	receipt,
	participant,
	outcomingDebtId,
}) => {
	if (
		participant.balance !== 0n &&
		!debtAmountSchema.safeParse(participant.balance).success
	) {
		return <InvalidDebtAmountButton />;
	}
	return outcomingDebtId ? (
		<ReceiptParticipantDebtActions
			receipt={receipt}
			participant={participant}
			outcomingDebtId={outcomingDebtId}
		/>
	) : participant.balance === 0n ? (
		<Icon name="zero" className="size-icon-xl" />
	) : (
		<ReceiptParticipantNoDebtAction
			receipt={receipt}
			participant={participant}
		/>
	);
};
