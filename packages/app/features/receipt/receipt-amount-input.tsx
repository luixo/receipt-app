import React from "react";

import { useMutation } from "@tanstack/react-query";

import { CurrenciesPicker } from "~app/components/app/currencies-picker";
import { useReceiptContext } from "~app/features/receipt-components/context";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import type { Receipt } from "~app/trpc-types";
import { formatCurrency, getCurrencySymbol } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { getItemTotal } from "~app/utils/receipt-item";
import { useTRPC } from "~app/utils/trpc";
import { Text } from "~components/text";
import { View } from "~components/view";
import { options as receiptsUpdateOptions } from "~mutations/receipts/update";

type Props = {
	receipt: Receipt;
	isLoading: boolean;
};

export const ReceiptAmountInput: React.FC<Props> = ({ receipt, isLoading }) => {
	const trpc = useTRPC();
	const locale = useLocale();
	const [
		isModalOpen,
		{ switchValue: switchModalOpen, setTrue: openModal, setFalse: closeModal },
	] = useBooleanState();

	const updateReceiptMutation = useMutation(
		trpc.receipts.update.mutationOptions(
			useTrpcMutationOptions(receiptsUpdateOptions),
		),
	);
	const saveCurrency = React.useCallback(
		(nextCurrencyCode: CurrencyCode) => {
			closeModal();
			if (nextCurrencyCode === receipt.currencyCode) {
				return;
			}
			updateReceiptMutation.mutate({
				id: receipt.id,
				update: { type: "currencyCode", currencyCode: nextCurrencyCode },
			});
		},
		[updateReceiptMutation, receipt.id, receipt.currencyCode, closeModal],
	);
	const { changingCurrency } = useReceiptContext();
	const pendingPriceEdit = useTrpcMutationState<
		"receiptItems.add" | "receiptItems.remove" | "receiptItems.update"
	>(
		trpc.receiptItems.pathKey(),
		(input, { meta, state }) =>
			state.status === "pending" &&
			meta?.balanceEditReceiptId === receipt.id &&
			(!("update" in input) || input.update.type === "price"),
	);
	const disabled =
		changingCurrency ||
		Boolean(pendingPriceEdit) ||
		isLoading ||
		receipt.ownerPeerId !== receipt.selfPeerId;
	const sum = receipt.items.reduce(
		(total, item) => total + getItemTotal(item),
		0n,
	);

	return (
		<View className="flex flex-row gap-xs">
			<Text className="text-2xl">
				{formatCurrency(locale, receipt.currencyCode, sum, { showCode: false })}
			</Text>
			<View onPress={disabled ? undefined : openModal}>
				<Text className="text-2xl">
					{getCurrencySymbol(locale, receipt.currencyCode)}
				</Text>
			</View>
			<CurrenciesPicker
				onChange={disabled ? closeModal : saveCurrency}
				modalOpen={isModalOpen}
				switchModalOpen={switchModalOpen}
				topQueryOptions={{ type: "receipts" }}
				selectedCurrencyCode={receipt.currencyCode}
			/>
		</View>
	);
};
