import React from "react";

import { useMutation } from "@tanstack/react-query";

import { useReceiptContext } from "~app/features/receipt-components/context";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { Receipt } from "~app/trpc-types";
import { useTRPC } from "~app/utils/trpc";
import { DateInput } from "~components/date-input";
import { options as receiptsUpdateOptions } from "~mutations/receipts/update";

type Props = {
	receipt: Receipt;
	isLoading: boolean;
};

export const ReceiptDateInput: React.FC<Props> = ({
	receipt,
	isLoading: isDisabled,
}) => {
	const trpc = useTRPC();
	const { registerPendingEdit } = useReceiptContext();
	const updateReceiptMutation = useMutation(
		trpc.receipts.update.mutationOptions(
			useTrpcMutationOptions(receiptsUpdateOptions),
		),
	);

	const saveDate = React.useCallback(
		(nextDate: Temporal.PlainDate) => {
			if (Temporal.PlainDate.compare(nextDate, receipt.issued) === 0) {
				return;
			}
			// Blur and Sync can fire before React Query notifies subscribers.
			updateReceiptMutation.mutate(
				{
					id: receipt.id,
					update: { type: "issued", issued: nextDate },
				},
				{ onSettled: registerPendingEdit?.() },
			);
		},
		[updateReceiptMutation, receipt.id, receipt.issued, registerPendingEdit],
	);

	return (
		<DateInput
			value={receipt.issued}
			onValueChange={saveDate}
			mutation={updateReceiptMutation}
			isDisabled={receipt.ownerPeerId !== receipt.selfPeerId || isDisabled}
		/>
	);
};
