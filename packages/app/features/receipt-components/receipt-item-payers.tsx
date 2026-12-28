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

type Props = {
	item: Item;
	className?: string;
};

export const ReceiptItemPayers: React.FC<Props> = ({ item, className }) => {
	const { t } = useTranslation("receipts");
	const { participants, receiptDisabled } = useReceiptContext();
	const { addItemPayer, removeItemPayer } = useActionsHooksContext();
	const isOwner = useIsOwner();
	const canEdit = useCanEdit();
	const trpc = useTRPC();

	const ownerPeerIds = participants
		.filter((participant) => participant.role === "owner")
		.map(({ peerId }) => peerId);
	const possibleParticipantIds = participants
		.map(({ peerId }) => peerId)
		.filter((participantId) => !ownerPeerIds.includes(participantId));
	const addedParticipantsIds = item.payers.map(({ peerId }) => peerId);
	const notAddedParticipantsIds = new Set(
		possibleParticipantIds.filter(
			(participantId) => !addedParticipantsIds.includes(participantId),
		),
	);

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

	const defaultOwnerOnly = item.payers.length === 0;
	return (
		<Select
			className={className}
			label={t("item.payer.label")}
			placeholder={t("item.payer.placeholder")}
			// Single selection drops extra keys on mount. Keep one-click replacement for a sole payer.
			selectionMode={addedParticipantsIds.length > 1 ? "multiple" : "single"}
			selectedKeys={defaultOwnerOnly ? ownerPeerIds : addedParticipantsIds}
			isDisabled={
				receiptDisabled ||
				pendingAdds.length !== 0 ||
				pendingRemovals.length !== 0
			}
			onSelectionChange={(keys) => {
				const choseDefaultOwner = keys.some(
					(id) =>
						ownerPeerIds.includes(id) && !addedParticipantsIds.includes(id),
				);
				const nextSelected = choseDefaultOwner ? [] : keys;
				for (const id of addedParticipantsIds.filter(
					(candidateId) => !nextSelected.includes(candidateId),
				)) {
					removeItemPayer(item.id, id);
				}
				for (const id of nextSelected.filter((candidateId) =>
					notAddedParticipantsIds.has(candidateId),
				)) {
					addItemPayer(item.id, id, 1);
				}
			}}
			variant="secondary"
			renderValue={(selectedParticipants) => {
				if (selectedParticipants.length === 1) {
					// oxlint-disable-next-line typescript/no-non-null-assertion
					const { peerId } = selectedParticipants[0]!;
					return (
						<LoadablePeer
							key={peerId}
							className={canEdit ? "cursor-pointer" : undefined}
							avatarProps={{ size: "sm", dimmed: defaultOwnerOnly }}
							id={peerId}
							foreign={!isOwner}
						/>
					);
				}
				return (
					<AvatarGroup
						className={canEdit ? "cursor-pointer" : undefined}
						size="sm"
					>
						{selectedParticipants
							.map((participant) => participant.peerId)
							.filter(isNonNullish)
							.map((peerId) => (
								<LoadablePeer key={peerId} id={peerId} foreign={!isOwner} />
							))}
					</AvatarGroup>
				);
			}}
			items={participants.toSorted(SORT_USERS)}
			getKey={({ peerId }) => peerId}
		>
			{({ peerId }) => <LoadablePeer id={peerId} foreign={!isOwner} />}
		</Select>
	);
};
