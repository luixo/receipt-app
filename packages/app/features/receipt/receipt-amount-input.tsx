import React from "react";

import { useIsMutating, useMutation } from "@tanstack/react-query";

import { CurrenciesPicker } from "~app/components/app/currencies-picker";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { Receipt } from "~app/trpc-types";
import { getCurrencySymbol } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { majorText, receiptTotal } from "~app/utils/money";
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
	// A pending insertion, deletion or edit can still restore a price in the old units.
	const changingPrices = useIsMutating({
		predicate: (mutation) => mutation.meta?.priceChangeReceiptId === receipt.id,
	});
	const disabled =
		updateReceiptMutation.isPending ||
		changingPrices !== 0 ||
		isLoading ||
		receipt.ownerPeerId !== receipt.selfPeerId;
	const sum = receiptTotal(receipt.items);

	return (
		<View className="flex flex-row gap-2">
			<Text className="text-2xl/9">{majorText(sum, receipt.currencyCode)}</Text>
			<View onPress={disabled ? undefined : openModal}>
				<Text className="text-2xl/9">
					{getCurrencySymbol(locale, receipt.currencyCode)}
				</Text>
			</View>
			<CurrenciesPicker
				onChange={saveCurrency}
				modalOpen={isModalOpen}
				switchModalOpen={switchModalOpen}
				topQueryOptions={{ type: "receipts" }}
				selectedCurrencyCode={receipt.currencyCode}
			/>
		</View>
	);
};
