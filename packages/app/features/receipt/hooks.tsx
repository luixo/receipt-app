import React from "react";

import { useIsMutating, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { EmptyCard } from "~app/components/empty-card";
import type {
	Item,
	Participant,
	Payer,
} from "~app/features/receipt-components/state";
import {
	getReceiptDebtIds,
	useParticipants,
} from "~app/hooks/use-participants";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import type { TRPCMutationKey, TRPCQueryInput } from "~app/trpc";
import type { Receipt } from "~app/trpc-types";
import type { CurrencyCode } from "~app/utils/currency";
import type { EmptyMutateOptions } from "~app/utils/queries";
import { useTRPC } from "~app/utils/trpc";
import { Text } from "~components/text";
import type { ViewReactNode } from "~components/view.web";
import type { PeerId, ReceiptId, ReceiptItemId } from "~db/ids";
import type { UseContextedMutationOptions } from "~mutations/context";
import { options as receiptItemConsumersAddOptions } from "~mutations/receipt-item-consumers/add";
import { options as receiptItemConsumersRemoveOptions } from "~mutations/receipt-item-consumers/remove";
import { options as receiptItemConsumersUpdateOptions } from "~mutations/receipt-item-consumers/update";
import { options as receiptItemPayersAddOptions } from "~mutations/receipt-item-payers/add";
import { options as receiptItemPayersRemoveOptions } from "~mutations/receipt-item-payers/remove";
import { options as receiptItemPayersUpdateOptions } from "~mutations/receipt-item-payers/update";
import { options as receiptItemsAddOptions } from "~mutations/receipt-items/add";
import { options as receiptItemsRemoveOptions } from "~mutations/receipt-items/remove";
import { options as receiptItemsUpdateOptions } from "~mutations/receipt-items/update";
import { options as receiptParticipantsAddOptions } from "~mutations/receipt-participants/add";
import { options as receiptParticipantsRemoveOptions } from "~mutations/receipt-participants/remove";
import { options as receiptParticipantsUpdateOptions } from "~mutations/receipt-participants/update";
import type { AssignableRole, Role } from "~web/handlers/receipts/utils";

export const useReceiptDebtSyncState = (receipt: Receipt) => {
	const trpc = useTRPC();
	const debtIds = getReceiptDebtIds(receipt);
	const pendingDebt = useTrpcMutationState<
		"debts.add" | "debts.update" | "debts.remove"
	>(
		trpc.debts.pathKey(),
		(input, { state, meta }) =>
			state.status === "pending" &&
			// Optimistic removal can already have dropped the id from the receipt.
			(meta?.syncReceiptId === receipt.id ||
				("id" in input
					? debtIds.includes(input.id)
					: input.receiptId === receipt.id)),
	);
	// New debts also copy the receipt's name, date and currency.
	const pendingReceipt = useTrpcMutationState<"receipts.update">(
		trpc.receipts.update.mutationKey(),
		({ id }, { state }) => id === receipt.id && state.status === "pending",
	);
	const edits = useIsMutating({
		predicate: ({ meta }) => meta?.balanceEditReceiptId === receipt.id,
	});
	const [queuedEdits, setQueuedEdits] = React.useState(0);
	const registerPendingEdit = React.useCallback(() => {
		setQueuedEdits((count) => count + 1);
		return () => setQueuedEdits((count) => count - 1);
	}, []);
	return {
		isSyncing: Boolean(pendingDebt),
		hasPendingEdits:
			Boolean(pendingReceipt) || edits !== 0 || queuedEdits !== 0,
		registerPendingEdit,
	};
};

const useBalanceEditOptions = <Path extends TRPCMutationKey>(
	options: UseContextedMutationOptions<Path, { receiptId: ReceiptId }>,
	receiptId: ReceiptId,
) =>
	useTrpcMutationOptions(options, {
		context: { receiptId },
		meta: { balanceEditReceiptId: receiptId },
	});

const useAddParticipant = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const addParticipantMutation = useMutation(
		trpc.receiptParticipants.add.mutationOptions(
			useTrpcMutationOptions(receiptParticipantsAddOptions, {
				meta: { balanceEditReceiptId: receiptId },
			}),
		),
	);
	return React.useCallback(
		(peerId: PeerId, role: AssignableRole, options: EmptyMutateOptions = {}) =>
			addParticipantMutation.mutate({ receiptId, peerId, role }, options),
		[addParticipantMutation, receiptId],
	);
};

const useRemoveParticipant = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const removeReceiptParticipantMutation = useMutation(
		trpc.receiptParticipants.remove.mutationOptions(
			useTrpcMutationOptions(receiptParticipantsRemoveOptions, {
				meta: { balanceEditReceiptId: receiptId },
			}),
		),
	);
	return React.useCallback(
		(peerId: PeerId, options: EmptyMutateOptions = {}) =>
			removeReceiptParticipantMutation.mutate({ receiptId, peerId }, options),
		[removeReceiptParticipantMutation, receiptId],
	);
};

const useUpdateParticipantRole = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const updateParticipantMutation = useMutation(
		trpc.receiptParticipants.update.mutationOptions(
			useTrpcMutationOptions(receiptParticipantsUpdateOptions, {
				meta: { balanceEditReceiptId: receiptId },
			}),
		),
	);
	return React.useCallback(
		(
			peerId: PeerId,
			nextRole: Exclude<Role, "owner">,
			options: EmptyMutateOptions = {},
		) =>
			updateParticipantMutation.mutate(
				{ receiptId, peerId, update: { type: "role", role: nextRole } },
				options,
			),
		[updateParticipantMutation, receiptId],
	);
};

const useAddPayer = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const addPayerMutation = useMutation(
		trpc.receiptItemConsumers.add.mutationOptions(
			useBalanceEditOptions(receiptItemConsumersAddOptions, receiptId),
		),
	);
	return React.useCallback(
		(peerId: PeerId, part: number, options: EmptyMutateOptions = {}) =>
			addPayerMutation.mutate({ itemId: receiptId, peerId, part }, options),
		[addPayerMutation, receiptId],
	);
};

const useRemovePayer = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const removePayerMutation = useMutation(
		trpc.receiptItemConsumers.remove.mutationOptions(
			useBalanceEditOptions(receiptItemConsumersRemoveOptions, receiptId),
		),
	);
	return React.useCallback(
		(peerId: PeerId, options: EmptyMutateOptions = {}) =>
			removePayerMutation.mutate({ itemId: receiptId, peerId }, options),
		[removePayerMutation, receiptId],
	);
};

const useUpdatePayerPart = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const updateParticipantMutation = useMutation(
		trpc.receiptItemConsumers.update.mutationOptions(
			useBalanceEditOptions(receiptItemConsumersUpdateOptions, receiptId),
		),
	);
	return React.useCallback(
		(peerId: PeerId, nextPart: number, options: EmptyMutateOptions = {}) =>
			updateParticipantMutation.mutate(
				{ itemId: receiptId, peerId, update: { type: "part", part: nextPart } },
				options,
			),
		[updateParticipantMutation, receiptId],
	);
};

const useAddItem = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const addItemMutation = useMutation(
		trpc.receiptItems.add.mutationOptions(
			useTrpcMutationOptions(receiptItemsAddOptions, {
				meta: { balanceEditReceiptId: receiptId },
			}),
		),
	);
	return React.useCallback(
		(
			name: string,
			price: bigint,
			quantity: number,
			options: EmptyMutateOptions = {},
		) => addItemMutation.mutate({ name, price, quantity, receiptId }, options),
		[addItemMutation, receiptId],
	);
};

const useRemoveItem = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const removeReceiptItemMutation = useMutation(
		trpc.receiptItems.remove.mutationOptions(
			useBalanceEditOptions(receiptItemsRemoveOptions, receiptId),
		),
	);
	return React.useCallback(
		(itemId: ReceiptItemId, options: EmptyMutateOptions = {}) =>
			removeReceiptItemMutation.mutate({ id: itemId }, options),
		[removeReceiptItemMutation],
	);
};

const useUpdateItemName = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const updateMutation = useMutation(
		trpc.receiptItems.update.mutationOptions(
			useBalanceEditOptions(receiptItemsUpdateOptions, receiptId),
		),
	);
	return React.useCallback(
		(itemId: ReceiptItemId, name: string, options: EmptyMutateOptions = {}) =>
			updateMutation.mutate(
				{ id: itemId, update: { type: "name", name } },
				options,
			),
		[updateMutation],
	);
};

const useUpdateItemPrice = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const updateMutation = useMutation(
		trpc.receiptItems.update.mutationOptions(
			useBalanceEditOptions(receiptItemsUpdateOptions, receiptId),
		),
	);
	return React.useCallback(
		(itemId: ReceiptItemId, price: bigint, options: EmptyMutateOptions = {}) =>
			updateMutation.mutate(
				{ id: itemId, update: { type: "price", price } },
				options,
			),
		[updateMutation],
	);
};

const useUpdateItemQuantity = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const updateMutation = useMutation(
		trpc.receiptItems.update.mutationOptions(
			useBalanceEditOptions(receiptItemsUpdateOptions, receiptId),
		),
	);
	return React.useCallback(
		(
			itemId: ReceiptItemId,
			quantity: number,
			options: EmptyMutateOptions = {},
		) =>
			updateMutation.mutate(
				{ id: itemId, update: { type: "quantity", quantity } },
				options,
			),
		[updateMutation],
	);
};

const useAddItemConsumer = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const addItemConsumerMutation = useMutation(
		trpc.receiptItemConsumers.add.mutationOptions(
			useBalanceEditOptions(receiptItemConsumersAddOptions, receiptId),
		),
	);
	return React.useCallback(
		(
			itemId: ReceiptItemId,
			peerId: PeerId,
			part: number,
			options: EmptyMutateOptions = {},
		) => addItemConsumerMutation.mutate({ itemId, peerId, part }, options),
		[addItemConsumerMutation],
	);
};

const useRemoveItemConsumer = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const removeItemConsumerMutation = useMutation(
		trpc.receiptItemConsumers.remove.mutationOptions(
			useBalanceEditOptions(receiptItemConsumersRemoveOptions, receiptId),
		),
	);
	return React.useCallback(
		(itemId: ReceiptItemId, peerId: PeerId, options: EmptyMutateOptions = {}) =>
			removeItemConsumerMutation.mutate({ itemId, peerId }, options),
		[removeItemConsumerMutation],
	);
};

const useUpdateItemConsumerPart = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const updateItemConsumerMutation = useMutation(
		trpc.receiptItemConsumers.update.mutationOptions(
			useBalanceEditOptions(receiptItemConsumersUpdateOptions, receiptId),
		),
	);
	return React.useCallback(
		(
			itemId: ReceiptItemId,
			peerId: PeerId,
			part: number,
			options: EmptyMutateOptions = {},
		) =>
			updateItemConsumerMutation.mutate(
				{ itemId, peerId, update: { type: "part", part } },
				options,
			),
		[updateItemConsumerMutation],
	);
};

const useAddItemPayer = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const addItemPayerMutation = useMutation(
		trpc.receiptItemPayers.add.mutationOptions(
			useBalanceEditOptions(receiptItemPayersAddOptions, receiptId),
		),
	);
	return React.useCallback(
		(
			itemId: ReceiptItemId,
			peerId: PeerId,
			part: number,
			options: EmptyMutateOptions = {},
		) => addItemPayerMutation.mutate({ itemId, peerId, part }, options),
		[addItemPayerMutation],
	);
};

const useRemoveItemPayer = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const removeItemPayerMutation = useMutation(
		trpc.receiptItemPayers.remove.mutationOptions(
			useBalanceEditOptions(receiptItemPayersRemoveOptions, receiptId),
		),
	);
	return React.useCallback(
		(itemId: ReceiptItemId, peerId: PeerId, options: EmptyMutateOptions = {}) =>
			removeItemPayerMutation.mutate({ itemId, peerId }, options),
		[removeItemPayerMutation],
	);
};

const useUpdateItemPayerPart = (receiptId: ReceiptId) => {
	const trpc = useTRPC();
	const updateItemPayerMutation = useMutation(
		trpc.receiptItemPayers.update.mutationOptions(
			useBalanceEditOptions(receiptItemPayersUpdateOptions, receiptId),
		),
	);
	return React.useCallback(
		(
			itemId: ReceiptItemId,
			peerId: PeerId,
			part: number,
			options: EmptyMutateOptions = {},
		) =>
			updateItemPayerMutation.mutate(
				{ itemId, peerId, update: { type: "part", part } },
				options,
			),
		[updateItemPayerMutation],
	);
};

export const useActionHooks = (receipt: Receipt) => ({
	addItem: useAddItem(receipt.id),
	removeItem: useRemoveItem(receipt.id),
	updateItemName: useUpdateItemName(receipt.id),
	updateItemPrice: useUpdateItemPrice(receipt.id),
	updateItemQuantity: useUpdateItemQuantity(receipt.id),
	addItemConsumer: useAddItemConsumer(receipt.id),
	removeItemConsumer: useRemoveItemConsumer(receipt.id),
	updateItemConsumerPart: useUpdateItemConsumerPart(receipt.id),
	addParticipant: useAddParticipant(receipt.id),
	removeParticipant: useRemoveParticipant(receipt.id),
	updateParticipantRole: useUpdateParticipantRole(receipt.id),
	addPayer: useAddPayer(receipt.id),
	removePayer: useRemovePayer(receipt.id),
	updatePayerPart: useUpdatePayerPart(receipt.id),
	addItemPayer: useAddItemPayer(receipt.id),
	removeItemPayer: useRemoveItemPayer(receipt.id),
	updateItemPayerPart: useUpdateItemPayerPart(receipt.id),
});

export type ReceiptContext = {
	receiptId: ReceiptId;
	currencyCode: CurrencyCode;
	selfPeerId: PeerId;
	ownerPeerId: PeerId;

	receiptDisabled: boolean;
	registerPendingEdit?: () => () => void;
	confirmItemRemoval: boolean;

	items: Item[];
	participants: Participant[];
	payers: Payer[];

	renderParticipantActions: (
		participant: ReturnType<typeof useParticipants>[number],
	) => ViewReactNode;
	getPeersSuggestOptions: () => TRPCQueryInput<"peers.suggest">["options"];
	emptyReceiptElement: React.ReactNode;
};

export const useGetReceiptContext = (
	receipt: Receipt,
	receiptDisabled: boolean,
	renderParticipantActions: ReceiptContext["renderParticipantActions"],
	registerPendingEdit: ReceiptContext["registerPendingEdit"],
): ReceiptContext => {
	const { t } = useTranslation("receipts");
	const participants = useParticipants(receipt);
	return {
		receiptId: receipt.id,
		selfPeerId: receipt.selfPeerId,
		payers: receipt.payers,
		ownerPeerId: receipt.ownerPeerId,
		currencyCode: receipt.currencyCode,
		receiptDisabled,
		registerPendingEdit,
		confirmItemRemoval: true,
		items: receipt.items,
		participants,
		renderParticipantActions,
		getPeersSuggestOptions: () => ({
			type: "not-connected-receipt",
			receiptId: receipt.id,
		}),
		emptyReceiptElement: (
			<EmptyCard title={t("empty.items.title")}>
				<Text variant="h3" className="text-center">
					{t("empty.items.message")}
				</Text>
			</EmptyCard>
		),
	};
};
