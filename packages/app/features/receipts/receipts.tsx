import React from "react";

import { useDebouncedCallback } from "@tanstack/react-pacer";
import { useMutation } from "@tanstack/react-query";
import type { ColumnDef, ReactTable, Row } from "@tanstack/react-table";
import {
	rowSelectionFeature,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";
import { Trans, useTranslation } from "react-i18next";
import { isNonNullish, omit, values } from "remeda";

import { EmptyCard } from "~app/components/empty-card";
import {
	PaginationBlock,
	PaginationBlockSkeleton,
} from "~app/components/pagination-block";
import { SuspendedOverlay } from "~app/components/pagination-overlay";
import { RemoveButton } from "~app/components/remove-button";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useCursorPaging } from "~app/hooks/use-cursor-paging";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTrpcMutationStates } from "~app/hooks/use-trpc-mutation-state";
import type { ReceiptPageEntry } from "~app/trpc-types";
import type {
	SearchParamState,
	SearchParamStateDefaulted,
} from "~app/utils/navigation";
import { useTRPC } from "~app/utils/trpc";
import { Divider } from "~components/divider";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";
import { Text } from "~components/text";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";
import { options as receiptsRemoveOptions } from "~mutations/receipts/remove";

import {
	ReceiptDetailsCell,
	ReceiptPreview,
	ReceiptPreviewSkeleton,
	ReceiptSumCell,
} from "./receipt-preview";

const SEARCH_UPDATE_DEBOUNCE = 1000;

const features = tableFeatures({ rowSelectionFeature });
type ReceiptsTable = ReactTable<typeof features, ReceiptPageEntry>;
export type ReceiptRow = Row<typeof features, ReceiptPageEntry>;

const ReceiptHeader = () => {
	const { t } = useTranslation("receipts");
	return (
		<View className="flex-8 p-inset-xs">
			<Text>{t("list.table.receipt")}</Text>
		</View>
	);
};

const SumHeader = () => {
	const { t } = useTranslation("receipts");
	return (
		<View className="flex-2 p-inset-xs">
			<Text className="self-end">{t("list.table.sum")}</Text>
		</View>
	);
};

const columns = [
	{ id: "receipt", header: ReceiptHeader, cell: ReceiptDetailsCell },
	{ id: "sum", header: SumHeader, cell: ReceiptSumCell },
] satisfies ColumnDef<typeof features, ReceiptPageEntry>[];

const ReceiptsWrapper: React.FC<{
	table?: ReceiptsTable;
	children: ViewReactNode;
}> = ({ table, children }) => (
	<>
		<View className="flex-row gap-xs">
			{table
				? table
						.getFlatHeaders()
						.map((header) => (
							<table.FlexRender key={header.id} header={header} />
						))
				: columns.map(({ id, header: Header }) => <Header key={id} />)}
			<View className="hidden flex-1 p-inset-xs sm:flex" />
		</View>
		<Divider />
		<View>{children}</View>
	</>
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
	sort: SearchParamState<"/_protected/receipts/", "sort">[0];
	filtersState: SearchParamState<"/_protected/receipts/", "filters">;
	limitState: SearchParamStateDefaulted<"/_protected/receipts/", "limit">;
	offsetState: SearchParamState<"/_protected/receipts/", "offset">;
};

export const Receipts = suspendedFallback<Props>(
	({ filtersState, sort, limitState: [limit, setLimit], offsetState }) => {
		const { t } = useTranslation("receipts");
		const trpc = useTRPC();
		const [filters, setFilters] = filtersState;
		const updateFiltersQuery = React.useCallback(
			(nextValue: string) =>
				setFilters((prev) => ({ ...prev, query: nextValue })),
			[setFilters],
		);
		const debounceUpdateFiltersQuery = useDebouncedCallback(
			updateFiltersQuery,
			{ wait: SEARCH_UPDATE_DEBOUNCE },
		);
		const { data, onPageChange, isPending } = useCursorPaging(
			trpc.receipts.getPaged,
			{ limit, orderBy: sort, filters },
			offsetState,
		);
		const table = useTable({
			features,
			columns,
			data: data.items,
			getRowId: (receipt) => receipt.id,
		});

		if (!data.count) {
			if (values(filters).filter(isNonNullish).length === 0) {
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
							text: (
								<Text variant="h3" className="shrink text-xl sm:text-2xl" />
							),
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
					totalCount={data.count}
					limit={limit}
					setLimit={setLimit}
					offset={offsetState[0]}
					onPageChange={onPageChange}
					selection={{
						items: rows,
						selectedItems: table.getSelectedRowModel().rows,
						setSelectedItems: () => table.toggleAllPageRowsSelected(),
					}}
					search={{
						onValueChange: debounceUpdateFiltersQuery,
						value: filters.query ?? "",
					}}
					endContent={<RemoveReceiptsButton table={table} />}
				/>
				<SuspendedOverlay isPending={isPending}>
					<ReceiptsWrapper table={table}>
						{rows.map((row) => (
							<ReceiptPreview key={row.id} row={row}>
								{row.getAllCells().map((cell) => (
									<table.FlexRender key={cell.id} cell={cell} />
								))}
							</ReceiptPreview>
						))}
					</ReceiptsWrapper>
				</SuspendedOverlay>
			</>
		);
	},
	({ limitState }) => (
		<>
			<PaginationBlockSkeleton limit={limitState[0]} />
			<SuspendedOverlay isPending>
				<ReceiptsWrapper>
					{Array.from({ length: limitState[0] }).map((_, index) => (
						// oxlint-disable-next-line react/no-array-index-key
						<ReceiptPreviewSkeleton key={index} />
					))}
				</ReceiptsWrapper>
			</SuspendedOverlay>
		</>
	),
);
