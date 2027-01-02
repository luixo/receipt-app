import React from "react";

import { skipToken, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { DebtIntention } from "~app/features/debts-intentions/debt-intention";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { Debt } from "~app/trpc-types";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { ConfirmDialog } from "~components/confirm-dialog";
import { Icon } from "~components/icons";
import { options as acceptDebtIntentionOptions } from "~mutations/debt-intentions/accept";

type Props = {
	debt: Debt;
	onAccepted: () => void;
};

export const DebtControlButtons: React.FC<Props> = ({ debt, onAccepted }) => {
	const { t } = useTranslation("debts");
	const trpc = useTRPC();
	const intention = React.useMemo(
		() =>
			debt.their
				? {
						id: debt.id,
						peerId: debt.peerId,
						amount: debt.their.amount,
						currencyCode: debt.their.currencyCode,
						updatedAt: debt.their.updatedAt,
						timestamp: debt.their.timestamp,
						note: debt.note,
						receiptId: debt.receiptId,
						current: {
							amount: debt.amount,
							currencyCode: debt.currencyCode,
							timestamp: debt.timestamp,
						},
					}
				: undefined,
		[
			debt.amount,
			debt.currencyCode,
			debt.id,
			debt.note,
			debt.receiptId,
			debt.their,
			debt.timestamp,
			debt.peerId,
		],
	);
	const acceptMutation = useMutation(
		trpc.debtIntentions.accept.mutationOptions(
			useTrpcMutationOptions(acceptDebtIntentionOptions, {
				context: intention ? { intention } : skipToken,
			}),
		),
	);
	const acceptSyncIntention = React.useCallback(() => {
		if (!intention) {
			return;
		}
		acceptMutation.mutate({ id: intention.id }, { onSuccess: onAccepted });
	}, [acceptMutation, intention, onAccepted]);

	return (
		<>
			{intention &&
			Temporal.ZonedDateTime.compare(debt.updatedAt, intention.updatedAt) <
				0 ? (
				<ConfirmDialog
					onConfirm={acceptSyncIntention}
					title={t("debt.acceptIntention.title")}
					subtitle={<DebtIntention intention={intention} />}
					confirmText={t("debt.acceptIntention.confirmText")}
				>
					{({ openModal }) => (
						<Button
							onPress={openModal}
							variant="danger-soft"
							isIconOnly
							testID="sync-button"
						>
							<Icon name="sync" className="size-icon" />
						</Button>
					)}
				</ConfirmDialog>
			) : null}
		</>
	);
};
