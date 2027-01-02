import type React from "react";

import { useTranslation } from "react-i18next";
import { isNonNullish } from "remeda";

import { LoadablePeer } from "~app/components/app/loadable-peer";
import { useTrpcMutationStates } from "~app/hooks/use-trpc-mutation-state";
import { useTRPC } from "~app/utils/trpc";
import { AvatarGroup } from "~components/avatar";
import { Select } from "~components/select";

import { useActionsHooksContext, useReceiptContext } from "./context";
import { useCanEdit, useIsOwner } from "./hooks";
import type { Item } from "./state";
import { SORT_USERS } from "./utils";

const RECEIPT_PAYERS = "receipt-payers";

type Props = {
	item: Item;
	className?: string;
};

export const ReceiptItemPayers: React.FC<Props> = ({ item, className }) => {
	const { t } = useTranslation("receipts");
	const {
		participants,
		payers: receiptPayers,
		receiptDisabled,
	} = useReceiptContext();
	const { addItemPayer, removeItemPayer } = useActionsHooksContext();
	const isOwner = useIsOwner();
	const canEdit = useCanEdit();
	const trpc = useTRPC();

	const ownerId = participants.find(({ role }) => role === "owner")?.peerId;
	const itemPayerIds = item.payers.map(({ peerId }) => peerId);
	const inheritsPayers = itemPayerIds.length === 0;
	// Keep the owner shortcut unless the owner needs a distinct item payment.
	const showReceiptOption =
		receiptPayers.some(({ peerId }) => peerId !== ownerId) ||
		itemPayerIds.some((id) => id === ownerId);
	const defaultKey = showReceiptOption ? RECEIPT_PAYERS : ownerId;
	const sortedParticipants = participants.toSorted(SORT_USERS);

	const pendingAdds = useTrpcMutationStates<"receiptItemPayers.add">(
		trpc.receiptItemPayers.add.mutationKey(),
		({ itemId }, mutation) =>
			itemId === item.id && mutation.state.status === "pending",
	);
	const pendingRemovals = useTrpcMutationStates<"receiptItemPayers.remove">(
		trpc.receiptItemPayers.remove.mutationKey(),
		({ itemId }, mutation) =>
			itemId === item.id && mutation.state.status === "pending",
	);

	return (
		<Select
			className={className}
			label={t("item.payer.label")}
			placeholder={t("item.payer.placeholder")}
			// Single selection drops extra keys on mount. Keep one-click replacement for a sole payer.
			selectionMode={itemPayerIds.length > 1 ? "multiple" : "single"}
			selectedKeys={
				inheritsPayers ? [defaultKey].filter(isNonNullish) : itemPayerIds
			}
			isDisabled={
				receiptDisabled ||
				pendingAdds.length !== 0 ||
				pendingRemovals.length !== 0
			}
			onSelectionChange={(keys) => {
				const nextSelected = keys.some((id) => id === defaultKey) ? [] : keys;
				for (const id of itemPayerIds.filter(
					(candidateId) => !nextSelected.includes(candidateId),
				)) {
					removeItemPayer(item.id, id);
				}
				for (const id of nextSelected.filter(
					(candidateId) => !itemPayerIds.includes(candidateId),
				)) {
					addItemPayer(item.id, id, 1);
				}
			}}
			variant="secondary"
			renderValue={(selected) => {
				const effectivePayers =
					inheritsPayers && receiptPayers.length !== 0
						? receiptPayers
						: selected;
				const payerIds = effectivePayers
					.map(({ peerId }) => peerId)
					.filter(isNonNullish);
				const [payerId] = payerIds;
				if (payerId !== undefined && payerIds.length === 1) {
					return (
						<LoadablePeer
							key={payerId}
							className={canEdit ? "cursor-pointer" : undefined}
							avatarProps={{ size: "sm", dimmed: inheritsPayers }}
							id={payerId}
							foreign={!isOwner}
						/>
					);
				}
				return (
					<AvatarGroup
						className={canEdit ? "cursor-pointer" : undefined}
						size="sm"
					>
						{payerIds.map((peerId) => (
							<LoadablePeer
								key={peerId}
								id={peerId}
								foreign={!isOwner}
								avatarProps={{ dimmed: inheritsPayers }}
							/>
						))}
					</AvatarGroup>
				);
			}}
			items={
				showReceiptOption
					? [{ peerId: undefined }, ...sortedParticipants]
					: sortedParticipants
			}
			getKey={({ peerId }) => peerId ?? RECEIPT_PAYERS}
			getTextValue={({ peerId }) => peerId ?? t("item.payer.receipt")}
		>
			{({ peerId }) =>
				peerId === undefined ? (
					t("item.payer.receipt")
				) : (
					<LoadablePeer id={peerId} foreign={!isOwner} />
				)
			}
		</Select>
	);
};
