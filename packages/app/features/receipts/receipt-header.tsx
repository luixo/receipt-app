import type React from "react";

import { useTranslation } from "react-i18next";

import { Button } from "~components/button";
import { Dropdown } from "~components/dropdown";
import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { View } from "~components/view";

import { ReceiptColumns } from "./receipt-columns";

type FilterProps = {
	ownedByMe?: boolean;
	onOwnershipChange?: (value: boolean | undefined) => void;
};

const FilterButton: React.FC<FilterProps> = ({
	ownedByMe,
	onOwnershipChange,
}) => {
	const { t } = useTranslation("receipts");

	return (
		<Dropdown
			items={[
				{
					key: "ownership",
					label: t("list.filters.ownership.label"),
					selectedKey:
						ownedByMe === undefined ? "all" : ownedByMe ? "mine" : "others",
					options: [
						{
							key: "all",
							label: t("list.filters.ownership.ownedByAnybody"),
							onPress: () => onOwnershipChange?.(undefined),
						},
						{
							key: "mine",
							label: t("list.filters.ownership.ownedByMe"),
							onPress: () => onOwnershipChange?.(true),
						},
						{
							key: "others",
							label: t("list.filters.ownership.ownedNotByMe"),
							onPress: () => onOwnershipChange?.(false),
						},
					],
				},
			]}
		>
			<Button
				isIconOnly
				size="sm"
				className="size-icon-lg"
				variant={ownedByMe === undefined ? "ghost" : "primary"}
				isDisabled={!onOwnershipChange}
				aria-label={t("list.filterButton")}
			>
				<Icon name="filter" className="size-icon-md" />
			</Button>
		</Dropdown>
	);
};

type Props = FilterProps & {
	newestFirst?: boolean;
	onSort?: () => void;
};

export const ReceiptHeader: React.FC<Props> = ({
	newestFirst = true,
	onSort,
	...filters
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
				<FilterButton {...filters} />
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
