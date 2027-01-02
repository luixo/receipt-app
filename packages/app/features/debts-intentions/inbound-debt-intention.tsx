import React from "react";

import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useNavigate } from "~app/hooks/navigation";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import type { DebtIntention as DebtIntentionData } from "~app/trpc-types";
import { formatCurrency } from "~app/utils/currency";
import { useTRPC } from "~app/utils/trpc";
import { Button, ButtonGroup } from "~components/button";
import { options as acceptDebtIntentionOptions } from "~mutations/debt-intentions/accept";

import { DebtIntention, SkeletonDebtIntention } from "./debt-intention";

export const SkeletonInboundDebtIntention = () => {
	const { t } = useTranslation("debts");
	return (
		<SkeletonDebtIntention>
			<ButtonGroup className="self-end">
				<Button isDisabled>{t("intentions.buttons.accept")}</Button>
				<Button variant="outline" isDisabled>
					{t("intentions.buttons.acceptAndEdit")}
				</Button>
				<Button isDisabled variant="outline">
					{t("intentions.buttons.reject")}
				</Button>
			</ButtonGroup>
		</SkeletonDebtIntention>
	);
};

type Props = {
	intention: DebtIntentionData;
};

export const InboundDebtIntention: React.FC<Props> = ({ intention }) => {
	const { t } = useTranslation("debts");
	const locale = useLocale();
	const trpc = useTRPC();
	const navigate = useNavigate();

	const acceptMutation = useMutation(
		trpc.debtIntentions.accept.mutationOptions(
			useTrpcMutationOptions(acceptDebtIntentionOptions, {
				context: { intention },
			}),
		),
	);
	const acceptSyncIntention = React.useCallback(
		(redirectToDebt = false) => {
			acceptMutation.mutate(
				{ id: intention.id },
				{
					onSuccess: () => {
						if (!redirectToDebt) {
							return;
						}
						navigate({ to: "/debts/$id", params: { id: intention.id } });
					},
				},
			);
		},
		[acceptMutation, intention.id, navigate],
	);

	const isPending = Boolean(
		useTrpcMutationState<"debtIntentions.accept">(
			trpc.debtIntentions.accept.mutationKey(),
			({ id }, { state }) => id === intention.id && state.status === "pending",
		),
	);
	return (
		<DebtIntention intention={intention} testID="inbound-debt-intention">
			<ButtonGroup className="self-end">
				<Button
					isDisabled={isPending}
					isPending={isPending}
					onPress={() => acceptSyncIntention()}
					title={t("intentions.buttons.acceptLong", {
						amount: formatCurrency(
							locale,
							intention.currencyCode,
							intention.amount,
						),
					})}
				>
					{t("intentions.buttons.accept")}
				</Button>
				<Button
					variant="outline"
					isDisabled={isPending}
					isPending={isPending}
					onPress={() => acceptSyncIntention(true)}
					title={t("intentions.buttons.acceptAndEditLong", {
						amount: formatCurrency(
							locale,
							intention.currencyCode,
							intention.amount,
						),
					})}
				>
					{t("intentions.buttons.acceptAndEdit")}
				</Button>
				<Button isDisabled variant="outline">
					{t("intentions.buttons.reject")}
				</Button>
			</ButtonGroup>
		</DebtIntention>
	);
};
