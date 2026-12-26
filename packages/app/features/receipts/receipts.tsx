import React from "react";

import { useDebouncedCallback } from "@tanstack/react-pacer";
import { useMutation } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";
import { omit } from "remeda";

import { EmptyCard } from "~app/components/empty-card";
import {
	PaginationBlock,
	PaginationBlockSkeleton,
} from "~app/components/pagination-block";
import { SuspendedOverlay } from "~app/components/pagination-overlay";
import { RemoveButton } from "~app/components/remove-button";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTrpcMutationStates } from "~app/hooks/use-trpc-mutation-state";
import { useTRPC } from "~app/utils/trpc";
import { Divider } from "~components/divider";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";
import { ScrollView } from "~components/scroll-view";
import { Text } from "~components/text";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";
import { options as receiptsRemoveOptions } from "~mutations/receipts/remove";

import {
	ReceiptPreview,
	ReceiptPreviewSkeleton,
	receiptColumns,
} from "./receipt-preview";
import type { ReceiptsTable } from "./use-receipts-table";
import { useReceiptLimit } from "./use-receipts-table";

const SEARCH_UPDATE_DEBOUNCE = 1000;

const ReceiptsWrapper: React.FC<{
	table?: ReceiptsTable;
	children: ViewReactNode;
}> = ({ table, children }) => (
	<ScrollView
		horizontal
		contentContainerClassName="grow"
		testID="receipt-table"
	>
		<View className="grow gap-xs">
			<View className="flex-row items-center gap-xs">
				{table
					? table.getFlatHeaders().map((header) => (
							<View
								key={header.id}
								className={header.column.columnDef.meta?.className}
							>
								<table.FlexRender header={header} />
							</View>
						))
					: receiptColumns.map(({ id, header: Header, meta }) => (
							<View key={id} className={meta.className}>
								<Header />
							</View>
						))}
			</View>
			<Divider />
			<View>{children}</View>
		</View>
	</ScrollView>
);

const RemoveReceiptsButton: React.FC<{
	table: ReceiptsTable;
}> = ({ table }) => {
	const trpc = useTRPC();
	const { mutate } = useMutation(
		trpc.receipts.remove.mutationOptions(
			useTrpcMutationOptions(receiptsRemoveOptions, {
				onSuccess: (_, { id }) =>
					table.setRowSelection((selection) => omit(selection, [id])),
			}),
		),
	);
	const pending = useTrpcMutationStates<"receipts.remove">(
		trpc.receipts.remove.mutationKey(),
		({ id }, mutation) =>
			mutation.state.status === "pending" && id in table.getRowModel().rowsById,
	);
	const selectedRows = table.getSelectedRowModel().rows;
	const onRemoveSelected = React.useCallback(() => {
		for (const { original } of selectedRows) {
			mutate({ id: original.id });
		}
	}, [mutate, selectedRows]);
	return (
		<RemoveButton
			onRemove={onRemoveSelected}
			mutation={{ isPending: pending.length !== 0 }}
			isIconOnly
			isDisabled={selectedRows.length === 0}
			noConfirm={selectedRows.length < 2}
		/>
	);
};

type Props = {
	table: ReceiptsTable;
	isPending: boolean;
};

export const Receipts: React.FC<Props> = ({ table, isPending }) => {
	const { t } = useTranslation("receipts");
	const { pagination, columnFilters } = table.state;
	const query =
		typeof table.state.globalFilter === "string"
			? table.state.globalFilter
			: "";
	const debounceUpdateFiltersQuery = useDebouncedCallback(
		(value: string) => table.setGlobalFilter(value),
		{ wait: SEARCH_UPDATE_DEBOUNCE },
	);

	if (!table.getRowCount()) {
		if (!query && columnFilters.length === 0) {
			return (
				<Text variant="h3" className="text-center">
					{t("list.noResults")}
				</Text>
			);
		}
		return (
			<EmptyCard title={t("list.empty.title")}>
				<Trans
					t={t}
					i18nKey="list.empty.message"
					parent={View}
					className="flex-row items-center justify-center"
					components={{
						text: <Text variant="h3" className="shrink text-xl sm:text-2xl" />,
						icon: (
							<ButtonLink
								to="/receipts/add"
								title={t("list.addButton")}
								variant="outline"
								className="mx-xs"
								isIconOnly
							>
								<Icon name="add" className="size-icon" />
							</ButtonLink>
						),
					}}
				/>
			</EmptyCard>
		);
	}

	const { rows } = table.getRowModel();
	return (
		<>
			<PaginationBlock
				totalCount={table.getRowCount()}
				limit={pagination.pageSize}
				setLimit={table.setPageSize}
				offset={pagination.pageIndex * pagination.pageSize}
				onPageChange={(page) => table.setPageIndex(page - 1)}
				selection={{
					items: rows,
					selectedItems: table.getSelectedRowModel().rows,
					setSelectedItems: () => table.toggleAllPageRowsSelected(),
				}}
				search={{
					onValueChange: debounceUpdateFiltersQuery,
					value: query,
				}}
				endContent={<RemoveReceiptsButton table={table} />}
			/>
			<SuspendedOverlay isPending={isPending}>
				<ReceiptsWrapper table={table}>
					{rows.map((row) => (
						<ReceiptPreview key={row.id} row={row} />
					))}
				</ReceiptsWrapper>
			</SuspendedOverlay>
		</>
	);
};

export const ReceiptsSkeleton = () => {
	const [limit] = useReceiptLimit();
	return (
		<>
			<PaginationBlockSkeleton limit={limit} />
			<SuspendedOverlay isPending>
				<ReceiptsWrapper>
					{Array.from({ length: limit }).map((_, index) => (
						// oxlint-disable-next-line react/no-array-index-key
						<ReceiptPreviewSkeleton key={index} />
					))}
				</ReceiptsWrapper>
			</SuspendedOverlay>
		</>
	);
};
