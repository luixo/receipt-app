import React from "react";

import { Trans, useTranslation } from "react-i18next";

import { LoadablePeer } from "~app/components/app/loadable-peer";
import { SkeletonPeer } from "~app/components/app/peer";
import { ErrorMessage } from "~app/components/error-message";
import { RemoveDropdown } from "~app/components/remove-button";
import { ReceiptItemConsumerInput } from "~app/features/receipt-components/receipt-item-consumer-input";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import { formatCurrency } from "~app/utils/currency";
import { getItemTotal } from "~app/utils/receipt-item";
import { skeletonSamples } from "~app/utils/skeleton-samples";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { Card } from "~components/card";
import { Icon } from "~components/icons";
import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import { View } from "~components/view";
import type { ViewHandle } from "~components/view.base";
import { useRng } from "~utils/random";

import { useActionsHooksContext, useReceiptContext } from "./context";
import { useCanEdit, useIsOwner } from "./hooks";
import { ReceiptItemConsumers } from "./receipt-item-consumers";
import { ReceiptItemNameInput } from "./receipt-item-name-input";
import { ReceiptItemPayers } from "./receipt-item-payers";
import { ReceiptItemPriceInput } from "./receipt-item-price-input";
import { ReceiptItemQuantityInput } from "./receipt-item-quantity-input";
import type { Item } from "./state";
import { SORT_USERS } from "./utils";

type Props = {
	item: Item;
	ref: React.Ref<ViewHandle | null>;
};

export const ReceiptItem: React.FC<Props> = ({ item, ref }) => {
	const { t } = useTranslation("receipts");
	const {
		currencyCode,
		participants,
		confirmItemRemoval,
		receiptDisabled,
		changingCurrency,
	} = useReceiptContext();
	const { addItemConsumer, removeItem } = useActionsHooksContext();
	const canEdit = useCanEdit();
	const isOwner = useIsOwner();
	const locale = useLocale();

	const trpc = useTRPC();
	const removeItemMutationState = useTrpcMutationState<"receiptItems.remove">(
		trpc.receiptItems.remove.mutationKey(),
		(vars) => vars.id === item.id,
	);
	const isRemovalPending = removeItemMutationState?.status === "pending";
	const isDisabled = receiptDisabled || isRemovalPending;

	const participantsIds = React.useMemo(
		() => participants.map(({ peerId }) => peerId),
		[participants],
	);
	const addedParticipantsIds = React.useMemo(
		() => item.consumers.map((consumer) => consumer.peerId),
		[item.consumers],
	);
	const notAddedParticipantsIds = React.useMemo(
		() =>
			participantsIds.filter(
				(participantId) => !addedParticipantsIds.includes(participantId),
			),
		[addedParticipantsIds, participantsIds],
	);
	const onAddEveryItemParticipant = React.useCallback(() => {
		for (const participantId of notAddedParticipantsIds) {
			addItemConsumer(item.id, participantId, 1);
		}
	}, [addItemConsumer, item.id, notAddedParticipantsIds]);
	const sortedConsumers = item.consumers.toSorted(SORT_USERS);

	return (
		<View ref={ref} testID="receipt-item">
			<Card
				headerClassName="flex flex-col items-start justify-between gap-xs"
				header={
					<>
						<View className="flex w-full flex-row justify-between gap-md">
							<View className="flex flex-row items-center gap-md">
								<ReceiptItemNameInput
									item={item}
									isDisabled={isRemovalPending}
								/>
								{canEdit && notAddedParticipantsIds.length > 1 ? (
									<Button
										variant="secondary"
										size="sm"
										isDisabled={isDisabled}
										onPress={onAddEveryItemParticipant}
									>
										{t("item.participants.everyone")}
									</Button>
								) : null}
							</View>
							{canEdit ? (
								<RemoveDropdown
									label={t("item.removeButton.label")}
									noConfirm={!confirmItemRemoval || item.consumers.length === 0}
									onRemove={() => removeItem(item.id)}
									mutation={{ isPending: isDisabled || changingCurrency }}
									subtitle={t("item.removeButton.confirmSubtitle")}
									testID="receipt-item-menu"
								/>
							) : null}
						</View>
						<View className="flex-row flex-wrap items-center gap-xs">
							<ReceiptItemPriceInput
								key={currencyCode}
								item={item}
								isDisabled={isRemovalPending || changingCurrency}
								className="shrink-0 sm:w-36"
							/>
							<Text>{t("item.crossMark")}</Text>
							<ReceiptItemQuantityInput
								item={item}
								isDisabled={isRemovalPending}
								className="shrink-0 sm:w-36"
							/>
							<Text>
								{t("item.amount", {
									amount: formatCurrency(
										locale,
										currencyCode,
										getItemTotal(item),
									),
								})}
							</Text>
						</View>
					</>
				}
				bodyClassName="gap-xs"
			>
				{canEdit ? (
					<View className="flex w-full flex-1 flex-col items-center justify-stretch self-end sm:flex-row sm:justify-between sm:gap-md">
						<ReceiptItemPayers item={item} className="sm:w-[40%]" />
						<Icon
							name="arrow-right"
							className="size-icon-xl rotate-90 sm:rotate-0"
						/>
						<ReceiptItemConsumers item={item} className="sm:w-[40%]" />
					</View>
				) : null}
				{sortedConsumers.length <= 1 ? null : (
					<>
						{sortedConsumers.map((consumer) => {
							const matchedParticipant = participants.find(
								(participant) => participant.peerId === consumer.peerId,
							);
							if (!matchedParticipant) {
								return (
									<ErrorMessage
										key={consumer.peerId}
										message={t("item.participants.orphanedError", {
											peerId: consumer.peerId,
										})}
									/>
								);
							}
							return (
								<View
									key={consumer.peerId}
									className="items-start justify-between gap-xs sm:gap-md min-[500px]:flex-row"
								>
									<LoadablePeer
										id={matchedParticipant.peerId}
										foreign={!isOwner}
									/>
									<View className="flex-row gap-xs self-end">
										<ReceiptItemConsumerInput
											consumer={consumer}
											item={item}
											isDisabled={isRemovalPending}
										/>
									</View>
								</View>
							);
						})}
					</>
				)}
			</Card>
		</View>
	);
};

const consumersSkeletonItems = Array.from({ length: 2 }, (_, index) => index);

export const ReceiptItemSkeleton: React.FC = () => {
	const { t } = useTranslation("receipts");
	const rng = useRng();
	const price = rng(12, 500);
	const part = rng(1, 30) / 10;
	return (
		<Card
			headerClassName="flex flex-col items-start justify-between gap-xs"
			header={
				<>
					<SkeletonText sample={skeletonSamples.item} variant="h4" />
					<View className="flex-row flex-wrap items-center gap-xs">
						<Trans
							t={t}
							i18nKey="item.skeletonAmount"
							components={{
								skeleton: <SkeletonText sample={String(price)} />,
							}}
						/>
					</View>
				</>
			}
			bodyClassName="gap-xs"
		>
			{consumersSkeletonItems.map((index) => (
				<View
					key={index}
					className="items-start justify-between gap-xs sm:gap-md min-[500px]:flex-row"
				>
					<SkeletonPeer />
					<View className="flex-row gap-xs self-end">
						<Trans
							t={t}
							i18nKey="item.consumer.skeletonAmount"
							components={{
								skeleton: <SkeletonText sample={String(part)} />,
							}}
						/>
					</View>
				</View>
			))}
		</Card>
	);
};
