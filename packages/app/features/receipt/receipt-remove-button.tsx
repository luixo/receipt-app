import React from "react";

import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { RemoveDropdown } from "~app/components/remove-button";
import { useNavigate } from "~app/hooks/navigation";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { Receipt } from "~app/trpc-types";
import { useTRPC } from "~app/utils/trpc";
import { options as receiptsRemoveOptions } from "~mutations/receipts/remove";

type Props = {
	receipt: Receipt;
	isDisabled: boolean;
	setLoading: (nextLoading: boolean) => void;
};

export const ReceiptRemoveButton: React.FC<Props> = ({
	receipt,
	isDisabled,
	setLoading,
}) => {
	const { t } = useTranslation("receipts");
	const trpc = useTRPC();
	const navigate = useNavigate();
	const removeReceiptMutation = useMutation(
		trpc.receipts.remove.mutationOptions(
			useTrpcMutationOptions(receiptsRemoveOptions, {
				onSuccess: () => navigate({ to: "/receipts", replace: true }),
			}),
		),
	);
	React.useEffect(
		() => setLoading(removeReceiptMutation.isPending),
		[removeReceiptMutation.isPending, setLoading],
	);
	const removeReceipt = React.useCallback(
		() => removeReceiptMutation.mutate({ id: receipt.id }),
		[removeReceiptMutation, receipt.id],
	);

	return (
		<RemoveDropdown
			label={t("receipt.removeButton.text")}
			noConfirm={receipt.items.length === 0}
			onRemove={removeReceipt}
			isDisabled={isDisabled}
			mutation={removeReceiptMutation}
			subtitle={t("receipt.removeButton.confirmSubtitle")}
		/>
	);
};
