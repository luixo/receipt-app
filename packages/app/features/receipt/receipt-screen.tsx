import React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { LoadablePeer } from "~app/components/app/loadable-peer";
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
import { useLocale } from "~app/hooks/use-locale";
import { formatCurrency } from "~app/utils/currency";
import { getUnmatchedReceiptDebts } from "~app/utils/debts";
import { skeletonSamples } from "~app/utils/skeleton-samples";
import { useTRPC } from "~app/utils/trpc";
import { Alert } from "~components/alert";
import { BackLink } from "~components/back-link";
import { Icon } from "~components/icons";
import { Link } from "~components/link";
import { Skeleton } from "~components/skeleton";
import { SkeletonAvatar } from "~components/skeleton-avatar";
import { SkeletonDateInput } from "~components/skeleton-date-input";
import { SkeletonText } from "~components/skeleton-text";
import { View } from "~components/view";
import { CURRENCY_CODES } from "~utils/currency-data";
import { useRng } from "~utils/random";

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
				<Icon name="receipt" className="size-icon-xl" />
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
		const unmatchedDebts = getUnmatchedReceiptDebts(receipt);
		const actionsHooks = useActionHooks(receipt);
		const getReceiptContext = useGetReceiptContext(
			receipt,
			deleteLoading,
			(participant) =>
				isOwner && receipt.selfPeerId !== participant.peerId ? (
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
						!isOwner || deleteLoading ? null : isEditing ? (
							<ReceiptNameInput
								receipt={receipt}
								isLoading={deleteLoading}
								unsetEditing={unsetEditing}
							/>
						) : (
							<Icon
								name="pencil"
								aria-label={t("receipt.form.name.editButton")}
								className="size-icon"
								onClick={setEditing}
							/>
						)
					}
				>
					{isEditing ? undefined : receipt.name}
				</Header>

				<ReceiptContext value={getReceiptContext}>
					<ActionsHooksContext value={actionsHooks}>
						<View className="items-start gap-xs">
							<View className="flex w-full flex-row items-start justify-between gap-xs">
								<ReceiptDateInput receipt={receipt} isLoading={deleteLoading} />
								<View className="flex flex-row gap-xs">
									<LoadablePeerAvatar id={receipt.ownerPeerId} />
									{isOwner ? (
										<ReceiptSyncButton
											receipt={receipt}
											isPending={deleteLoading}
										/>
									) : (
										<ReceiptGuestControlButton receipt={receipt} />
									)}
								</View>
							</View>
							<View className="flex flex-col items-start justify-center gap-xs sm:flex-row sm:items-center">
								<ReceiptAmountInput
									receipt={receipt}
									isLoading={deleteLoading}
								/>
								<ReceiptParticipants debts={receipt.debts} />
							</View>
						</View>
						{unmatchedDebts.length === 0 ? null : (
							<Alert
								status="warning"
								title={t("receipt.unmatchedDebts.title")}
								description={t("receipt.unmatchedDebts.description")}
							>
								<View className="gap-xs">
									{unmatchedDebts.map(({ id: debtId, peerId }) => (
										<Link key={debtId} to="/debts/$id" params={{ id: debtId }}>
											<LoadablePeer id={peerId} />
										</Link>
									))}
								</View>
							</Alert>
						)}
						<ReceiptItems />
					</ActionsHooksContext>
				</ReceiptContext>
			</>
		);
	},
	() => {
		const { t } = useTranslation("receipts");
		const locale = useLocale();
		const rng = useRng();
		// oxlint-disable-next-line typescript/no-non-null-assertion
		const currencyCode = CURRENCY_CODES.at(rng(0, CURRENCY_CODES.length - 1))!;
		const amount = formatCurrency(
			locale,
			currencyCode,
			skeletonSamples.amount(rng, currencyCode),
		);
		return (
			<>
				<Header endContent={<Skeleton className="size-icon rounded-sm" />}>
					{t("receipt.loading")}
				</Header>
				<View className="items-start gap-xs">
					<View className="flex w-full flex-row items-start justify-between gap-xs">
						<SkeletonDateInput inputClassName="w-0" />
						<SkeletonAvatar />
					</View>
					<View className="flex flex-col items-start justify-center gap-xs sm:flex-row sm:items-center">
						<SkeletonText textClassName="text-2xl" sample={amount} />
						<ReceiptParticipantsPreviewSkeleton />
					</View>
				</View>
				<ReceiptItemsSkeleton amount={3} />
			</>
		);
	},
);
