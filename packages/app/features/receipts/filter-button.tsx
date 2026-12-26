import type React from "react";

import { useTranslation } from "react-i18next";

import { useBooleanState } from "~app/hooks/use-boolean-state";
import { Button } from "~components/button";
import { Divider } from "~components/divider";
import { Icon } from "~components/icons";
import { Modal } from "~components/modal";
import { Select } from "~components/select";
import { Text } from "~components/text";

import type { ReceiptsTable } from "./use-receipts-table";

type Props = { table?: ReceiptsTable };

export const FilterButton: React.FC<Props> = ({ table }) => {
	const { t } = useTranslation("receipts");
	const [filterModalOpen, { switchValue: switchFilterModal }] =
		useBooleanState(false);

	const dateColumn = table?.getColumn("date");
	const newestFirst = dateColumn?.getIsSorted() === "desc";
	const receiptColumn = table?.getColumn("receipt");
	const ownedByMe = receiptColumn?.getFilterValue();
	const options = [
		{ key: "mine", value: true, label: t("list.filters.ownership.ownedByMe") },
		{
			key: "others",
			value: false,
			label: t("list.filters.ownership.ownedNotByMe"),
		},
		{
			key: "all",
			value: undefined,
			label: t("list.filters.ownership.ownedByAnybody"),
		},
	];

	return (
		<>
			<Button isIconOnly onPress={switchFilterModal} isDisabled={!table}>
				<Icon name="filter" className="size-icon" />
			</Button>
			<Modal
				isOpen={filterModalOpen}
				onOpenChange={switchFilterModal}
				bodyClassName="items-center"
			>
				<Button
					variant="outline"
					onPress={() => dateColumn?.toggleSorting()}
					startContent={
						<Icon
							name={newestFirst ? "sort-down" : "sort-up"}
							className="size-icon"
						/>
					}
				>
					{newestFirst
						? t("list.sorting.newestFirst")
						: t("list.sorting.oldestFirst")}
				</Button>
				<Divider />
				<Text className="text-2xl font-medium">{t("list.filters.title")}</Text>
				<Select
					items={options}
					label={t("list.filters.ownership.label")}
					placeholder=""
					renderValue={(values) =>
						values.map(({ key, label }) => <Text key={key}>{label}</Text>)
					}
					selectedKeys={[
						options.find(({ value }) => value === ownedByMe)?.key ?? "all",
					]}
					onSelectionChange={([key]) =>
						receiptColumn?.setFilterValue(
							options.find((option) => option.key === key)?.value,
						)
					}
					disallowEmptySelection
					getKey={({ key }) => key}
				>
					{({ label }) => <Text>{label}</Text>}
				</Select>
			</Modal>
		</>
	);
};
