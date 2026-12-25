import React from "react";

import { useTranslation } from "react-i18next";

import { useLocale } from "~app/hooks/use-locale";
import { formatCurrency } from "~app/utils/currency";
import { getReceiptItemTotal } from "~app/utils/receipt";
import { Checkbox } from "~components/checkbox";
import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { View } from "~components/view";
import type { ViewHandle } from "~components/view.base";
import type { ReceiptItemId } from "~db/ids";

import { useReceiptContext } from "./context";

type InnerProps = {
	itemsRef: React.RefObject<Record<ReceiptItemId, ViewHandle | null>>;
};

export const ReceiptEmptyItems: React.FC<InnerProps> = ({ itemsRef }) => {
	const { t } = useTranslation("receipts");
	const { currencyCode, items } = useReceiptContext();
	const locale = useLocale();
	const emptyItems = items.filter((item) => item.consumers.length === 0);
	const onEmptyItemClick = React.useCallback(
		(id: ReceiptItemId) => {
			const matchedItem = itemsRef.current[id];
			if (!matchedItem) {
				return;
			}
			matchedItem.scrollIntoView();
		},
		[itemsRef],
	);
	if (emptyItems.length === 0) {
		return;
	}
	return (
		<View className="gap-xs" testID="receipt-empty-items">
			<Text variant="h4">{t("item.noParticipantsItemsSection.label")}</Text>
			{emptyItems.map((item) => (
				<Checkbox
					key={item.id}
					variant="secondary"
					className="bg-warning text-warning-foreground"
					isSelected
					onValueChange={() => onEmptyItemClick(item.id)}
					icon={<Icon name="arrow-down" className="size-icon-sm" />}
				>
					{t("item.noParticipantsItemsSection.itemLabel", {
						name: item.name,
						amount: formatCurrency(
							locale,
							currencyCode,
							getReceiptItemTotal(item),
						),
					})}
				</Checkbox>
			))}
		</View>
	);
};
