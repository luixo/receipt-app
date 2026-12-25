import React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { LoadablePeerAvatar } from "~app/components/app/loadable-peer-avatar";
import { PageHeader } from "~app/components/page-header";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import {
	ActionsHooksContext,
	ReceiptContext,
} from "~app/features/receipt-components/context";
import {
	ReceiptItems,
	ReceiptItemsSkeleton,
} from "~app/features/receipt-components/receipt-items";
import {
	ReceiptParticipants,
	ReceiptParticipantsPreviewSkeleton,
} from "~app/features/receipt-components/receipt-participants";
import { getPathHooks } from "~app/hooks/navigation";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import { useTRPC } from "~app/utils/trpc";
import { BackLink } from "~components/back-link";
import { Icon } from "~components/icons";
import { Skeleton } from "~components/skeleton";
import { SkeletonAvatar } from "~components/skeleton-avatar";
import { SkeletonDateInput } from "~components/skeleton-date-input";
import { View } from "~components/view";

import { useActionHooks, useGetReceiptContext } from "./hooks";
import { ReceiptAmountInput } from "./receipt-amount-input";
import { ReceiptDateInput } from "./receipt-date-input";
import { ReceiptGuestControlButton } from "./receipt-guest-control-button";
import { ReceiptNameInput } from "./receipt-name-input";
import { ReceiptParticipantActions } from "./receipt-participant-actions";
import { ReceiptRemoveButton } from "./receipt-remove-button";
import { ReceiptSyncButton } from "./receipt-sync-button";

type HeaderProps = Omit<React.ComponentProps<typeof PageHeader>, "backHref">;

const Header: React.FC<HeaderProps> = ({ startContent, ...props }) => (
	<PageHeader
		startContent={
			<>
				<BackLink to="/receipts" />
				<Icon name="receipt" className="size-9" />
				{startContent}
			</>
		}
		{...props}
	/>
);

const { useParams } = getPathHooks("/_protected/receipts/$id");

export const ReceiptScreen = suspendedFallback(
	() => {
		const { id } = useParams();
		const { t } = useTranslation("receipts");
		const trpc = useTRPC();
		const { data: receipt } = useSuspenseQuery(
			trpc.receipts.get.queryOptions({ id }),
		);

		const [deleteLoading, setDeleteLoading] = React.useState(false);
		const [isEditing, { setFalse: unsetEditing, setTrue: setEditing }] =
			useBooleanState();
		const isOwner = receipt.selfPeerId === receipt.ownerPeerId;
		const changingCurrency =
			useTrpcMutationState<"receipts.update">(
				trpc.receipts.update.mutationKey(),
				(vars) => vars.id === receipt.id && vars.update.type === "currencyCode",
			)?.status === "pending";
		const disabled = !isOwner || deleteLoading || changingCurrency;
		const actionsHooks = useActionHooks(receipt);
		const getReceiptContext = useGetReceiptContext(
			receipt,
			disabled,
			(participant) =>
				!disabled && receipt.selfPeerId !== participant.peerId ? (
					<ReceiptParticipantActions
						participant={participant}
						receipt={receipt}
						outcomingDebtId={
							receipt.debts.direction === "outcoming"
								? receipt.debts.debts.find(
										({ peerId }) => peerId === participant.peerId,
									)?.id
								: undefined
						}
					/>
				) : null,
		);

		return (
			<>
				<Header
					aside={
						isOwner ? (
							<ReceiptRemoveButton
								receipt={receipt}
								setLoading={setDeleteLoading}
							/>
						) : null
					}
					endContent={
						disabled ? null : isEditing ? (
							<ReceiptNameInput
								receipt={receipt}
								isLoading={deleteLoading}
								unsetEditing={unsetEditing}
							/>
						) : (
							<Icon
								name="pencil"
								aria-label={t("receipt.form.name.editButton")}
								className="size-6"
								onClick={setEditing}
							/>
						)
					}
				>
					{isEditing ? undefined : receipt.name}
				</Header>

				<ReceiptContext value={getReceiptContext}>
					<ActionsHooksContext value={actionsHooks}>
						<View className="items-start gap-2">
							<View className="flex w-full flex-row items-start justify-between gap-2">
								<ReceiptDateInput receipt={receipt} isLoading={deleteLoading} />
								<View className="flex flex-row gap-2">
									<LoadablePeerAvatar id={receipt.ownerPeerId} />
									{isOwner ? (
										<ReceiptSyncButton receipt={receipt} isPending={disabled} />
									) : (
										<ReceiptGuestControlButton receipt={receipt} />
									)}
								</View>
							</View>
							<View className="flex flex-col items-start justify-center gap-2 sm:flex-row sm:items-center">
								<ReceiptAmountInput
									receipt={receipt}
									isLoading={deleteLoading}
								/>
								<ReceiptParticipants debts={receipt.debts} />
							</View>
						</View>
						<ReceiptItems />
					</ActionsHooksContext>
				</ReceiptContext>
			</>
		);
	},
	() => {
		const { t } = useTranslation("receipts");
		return (
			<>
				<Header>{t("receipt.loading")}</Header>
				<View className="items-start gap-2">
					<View className="flex w-full flex-row items-start justify-between gap-2">
						<SkeletonDateInput />
						<SkeletonAvatar />
					</View>
					<View className="flex flex-col justify-center gap-2 sm:flex-row">
						<Skeleton className="h-7 w-12 self-center rounded-md" />
						<ReceiptParticipantsPreviewSkeleton />
					</View>
				</View>
				<ReceiptItemsSkeleton amount={3} />
			</>
		);
	},
);
