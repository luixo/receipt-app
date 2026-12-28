import type React from "react";

import { useTranslation } from "react-i18next";

import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { View } from "~components/view";

import { ReceiptColumns } from "./receipt-columns";

type Props = {
	newestFirst?: boolean;
	onSort?: () => void;
};

export const ReceiptHeader: React.FC<Props> = ({
	newestFirst = true,
	onSort,
}) => {
	const { t } = useTranslation("receipts");
	const name = t("list.table.receipt");
	const issued = t("receipt.form.issued.label");
	const order = newestFirst
		? t("list.sorting.newestFirst")
		: t("list.sorting.oldestFirst");
	return (
		<ReceiptColumns sum={<Text>{t("list.table.sum")}</Text>}>
			<View className="flex-row items-start gap-xs">
				<View className="size-icon-lg" />
				<Button
					size="sm"
					variant="ghost"
					className="h-auto flex-1 flex-col items-start gap-0 rounded-md px-inset-xs"
					isDisabled={!onSort}
					onPress={onSort}
					aria-label={`${name} ${issued}: ${order}`}
					title={order}
				>
					<View className="min-h-icon-lg justify-center">
						<Text>{name}</Text>
					</View>
					<View className="flex-row items-center gap-2xs">
						<Text variant="body-xs" className="text-muted">
							{issued}
						</Text>
						<Icon
							name={newestFirst ? "sort-down" : "sort-up"}
							className="m-0 size-icon-sm"
						/>
					</View>
				</Button>
			</View>
		</ReceiptColumns>
	);
};
