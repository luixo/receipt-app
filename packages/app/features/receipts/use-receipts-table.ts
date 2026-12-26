import React from "react";

import type {
	Column,
	ColumnDef,
	ColumnFiltersState,
	ReactTable,
	Row,
} from "@tanstack/react-table";
import {
	columnFilteringFeature,
	globalFilteringFeature,
	rowPaginationFeature,
	rowSelectionFeature,
	rowSortingFeature,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";

import { getPathHooks } from "~app/hooks/navigation";
import { useCursorPaging } from "~app/hooks/use-cursor-paging";
import { useDefaultLimit } from "~app/hooks/use-default-limit";
import type { ReceiptPageEntry } from "~app/trpc-types";
import { useTRPC } from "~app/utils/trpc";
import { updateSetStateAction } from "~utils/react";

const { useQueryState, useDefaultedQueryState } = getPathHooks(
	"/_protected/receipts/",
);

const features = tableFeatures({
	columnFilteringFeature,
	globalFilteringFeature,
	rowSortingFeature,
	rowPaginationFeature,
	rowSelectionFeature,
	columnMeta: {} as { className: string; skeleton: React.JSX.Element },
});

export type ReceiptsTable = ReactTable<typeof features, ReceiptPageEntry>;
export type ReceiptRow = Row<typeof features, ReceiptPageEntry>;
export type ReceiptColumn = Column<typeof features, ReceiptPageEntry>;
export type ReceiptColumnDef = ColumnDef<typeof features, ReceiptPageEntry>;

export const useReceiptLimit = () =>
	useDefaultedQueryState("limit", useDefaultLimit());

export const useReceiptsTable = (columns: ReceiptColumnDef[]) => {
	const trpc = useTRPC();
	const [sort, setSort] = useQueryState("sort");
	const [filters, setFilters] = useQueryState("filters");
	const [limit, setLimit] = useReceiptLimit();
	const offsetState = useQueryState("offset");
	const { data, isPending, onPageChange } = useCursorPaging(
		trpc.receipts.getPaged,
		{ limit, orderBy: sort, filters },
		offsetState,
	);

	const pageIndex = Math.floor(offsetState[0] / limit);
	const pagination = React.useMemo(
		() => ({ pageIndex, pageSize: limit }),
		[pageIndex, limit],
	);
	const sorting = React.useMemo(
		() => [{ id: "date", desc: sort === "date-desc" }],
		[sort],
	);
	const columnFilters = React.useMemo<ColumnFiltersState>(
		() =>
			filters.ownedByMe === undefined
				? []
				: [{ id: "receipt", value: filters.ownedByMe }],
		[filters.ownedByMe],
	);
	const table = useTable({
		features,
		columns,
		data: data.items,
		getRowId: (receipt) => receipt.id,
		state: {
			pagination,
			sorting,
			columnFilters,
			globalFilter: filters.query ?? "",
		},
		manualPagination: true,
		rowCount: data.count,
		onPaginationChange: (updater) => {
			const next = updateSetStateAction(updater, pagination);
			if (next.pageSize === limit) {
				onPageChange(next.pageIndex + 1);
			} else {
				setLimit(next.pageSize);
			}
		},
		manualSorting: true,
		enableSortingRemoval: false,
		enableMultiSort: false,
		onSortingChange: (updater) => {
			const [next] = updateSetStateAction(updater, sorting);
			setSort(next?.desc === false ? "date-asc" : "date-desc");
		},
		manualFiltering: true,
		onGlobalFilterChange: (updater: React.SetStateAction<string>) =>
			setFilters((prev) => ({
				...prev,
				query: updateSetStateAction(updater, prev.query ?? ""),
			})),
		onColumnFiltersChange: (updater) => {
			const next = updateSetStateAction(updater, columnFilters);
			const ownedByMe = next.find(({ id }) => id === "receipt")?.value;
			setFilters((prev) => ({
				...prev,
				ownedByMe: typeof ownedByMe === "boolean" ? ownedByMe : undefined,
			}));
		},
	});
	return { table, isPending };
};
