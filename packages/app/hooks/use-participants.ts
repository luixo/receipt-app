import React from "react";

import { useSuspenseQueries } from "@tanstack/react-query";

import { useDecimals } from "~app/hooks/use-decimals";
import type { Receipt, ReceiptParticipant } from "~app/trpc-types";
import { getParticipantSums } from "~app/utils/receipt-item";
import { useTRPC } from "~app/utils/trpc";

export const getReceiptDebtIds = (receipt: Pick<Receipt, "debts">) =>
	receipt.debts.direction === "outcoming"
		? receipt.debts.debts.map(({ id }) => id)
		: receipt.debts.hasMine
			? [receipt.debts.id]
			: [];

const SORT_PARTICIPANTS = (a: ReceiptParticipant, b: ReceiptParticipant) => {
	// Sort first by owner
	if (a.role === "owner") {
		return -1;
	}
	if (b.role === "owner") {
		return 1;
	}
	// Sort everyone else by createdAt timestamp
	return Temporal.ZonedDateTime.compare(a.createdAt, b.createdAt);
};

export const useParticipants = (receipt: Omit<Receipt, "name">) => {
	const { fromUnitToSubunit, fromSubunitToUnit } = useDecimals();
	return React.useMemo(() => {
		// Guests see ownerPeerId in their own contacts, while shares use the owner's peer IDs.
		const owner = receipt.participants.find(({ role }) => role === "owner");
		const participantsSums = getParticipantSums(
			receipt.id,
			owner?.peerId ?? receipt.ownerPeerId,
			receipt.items,
			receipt.participants,
			receipt.payers,
			fromUnitToSubunit,
			fromSubunitToUnit,
		);
		return receipt.participants
			.toSorted(SORT_PARTICIPANTS)
			.map((participant) => {
				const matchedParticipant = participantsSums.find(
					({ peerId }) => peerId === participant.peerId,
				);
				if (!matchedParticipant) {
					throw new Error(
						"Expected to have matched participant on getting their sums",
					);
				}
				return {
					...participant,
					debt: matchedParticipant.debt,
					payment: matchedParticipant.payment,
					balance: matchedParticipant.balance,
				};
			});
	}, [fromSubunitToUnit, fromUnitToSubunit, receipt]);
};

export const useParticipantsWithDebts = (receipt: Omit<Receipt, "name">) => {
	const participants = useParticipants(receipt);
	const trpc = useTRPC();
	const debts = useSuspenseQueries({
		queries: getReceiptDebtIds(receipt).map((id) =>
			trpc.debts.get.queryOptions({ id }),
		),
	});
	const isOwner = receipt.ownerPeerId === receipt.selfPeerId;
	return participants.map((participant) => ({
		...participant,
		currentDebt: debts.find(({ data }) =>
			isOwner
				? data.peerId === participant.peerId
				: data.peerId === receipt.ownerPeerId &&
					participant.peerId === receipt.selfPeerId,
		)?.data,
	}));
};

export type Participant = ReturnType<typeof useParticipants>[number];
