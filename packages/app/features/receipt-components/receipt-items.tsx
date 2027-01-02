import React from "react";

import { Trans, useTranslation } from "react-i18next";
import { isPlainObject } from "remeda";

import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useTrpcMutationStates } from "~app/hooks/use-trpc-mutation-state";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { View } from "~components/view";
import type { ViewHandle } from "~components/view.base";
import type { ReceiptItemId } from "~db/ids";

import { AddReceiptItemForm } from "./add-receipt-item-form";
import { ReceiptContext, useReceiptContext } from "./context";
import { useCanEdit } from "./hooks";
import { ReceiptEmptyItems } from "./receipt-empty-items";
import { ReceiptItem, ReceiptItemSkeleton } from "./receipt-item";

export const SkeletonAddReceiptItemController = () => {
	const { t } = useTranslation("receipts");
	return (
		<Button variant="primary" className="w-full" isDisabled>
			<Trans
				t={t}
				i18nKey="add.addItemButton"
				components={{
					icon: <Icon name="add" className="size-icon" />,
					text: <Text />,
				}}
			/>
		</Button>
	);
};

const AddReceiptItemController: React.FC = () => {
	const { t } = useTranslation("receipts");
	const { receiptDisabled } = useReceiptContext();
	const canEdit = useCanEdit();
	const [isOpen, { setTrue: openForm }] = useBooleanState();

	if (isOpen && canEdit) {
		return <AddReceiptItemForm />;
	}
	return (
		<Button
			variant="primary"
			onPress={openForm}
			className="w-full"
			isDisabled={receiptDisabled || !canEdit}
		>
			<Trans
				t={t}
				i18nKey="add.addItemButton"
				components={{
					icon: <Icon name="add" className="size-icon" />,
					text: <Text />,
				}}
			/>
		</Button>
	);
};

export const ReceiptItems: React.FC = () => {
	const receipt = useReceiptContext();
	const { items, emptyReceiptElement, receiptId } = receipt;
	const trpc = useTRPC();
	// The add mutation stores the optimistic item's ID in its lifecycle context.
	const additions = useTrpcMutationStates<"receiptItems.add">(
		trpc.receiptItems.add.mutationKey(),
		(input, { state }) =>
			input.receiptId === receiptId && state.status === "pending",
	);
	const temporaryIds = new Set(
		additions.map(({ context }) =>
			isPlainObject(context) ? context.context : undefined,
		),
	);
	const disabledReceipt = { ...receipt, receiptDisabled: true };
	const itemsRef = React.useRef<Record<ReceiptItemId, ViewHandle | null>>({});
	const sortedItems = React.useMemo(
		() =>
			items.toSorted((a, b) =>
				Temporal.ZonedDateTime.compare(a.createdAt, b.createdAt),
			),
		[items],
	);
	if (items.length === 0) {
		return (
			<View className="gap-md" testID="receipt-items">
				<AddReceiptItemController />
				<>{emptyReceiptElement}</>
			</View>
		);
	}
	return (
		<View className="gap-md" testID="receipt-items">
			<AddReceiptItemController />
			<ReceiptEmptyItems itemsRef={itemsRef} />
			{sortedItems.map((item) => (
				<ReceiptContext
					key={item.id}
					value={temporaryIds.has(item.id) ? disabledReceipt : receipt}
				>
					<ReceiptItem
						item={item}
						ref={(element) => {
							itemsRef.current[item.id] = element;
						}}
					/>
				</ReceiptContext>
			))}
		</View>
	);
};

export const ReceiptItemsSkeleton: React.FC<{ amount: number }> = ({
	amount,
}) => {
	const items = React.useMemo(
		() => Array.from({ length: amount }, (_, index) => index),
		[amount],
	);
	return (
		<View className="gap-md">
			<SkeletonAddReceiptItemController />
			{items.map((index) => (
				<ReceiptItemSkeleton key={index} />
			))}
		</View>
	);
};
