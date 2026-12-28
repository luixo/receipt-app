import React from "react";

import type { ColumnFiltersState } from "@tanstack/react-table";
import {
	columnFilteringFeature,
	filterFn_equals,
	functionalUpdate,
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
import { useTRPC } from "~app/utils/trpc";

import { useOwnedReceiptIds } from "./use-owned-receipt-ids";

const { useQueryState, useDefaultedQueryState } = getPathHooks(
	"/_protected/receipts/",
);

const features = tableFeatures({
	columnFilteringFeature,
	globalFilteringFeature,
	rowSortingFeature,
	rowPaginationFeature,
	rowSelectionFeature,
});

// Only Name / Issued on has table interactions. Sum and sync are display-only.
const columns = [
	{ id: "receipt", sortDescFirst: true, filterFn: filterFn_equals },
];

export const getOwnership = (filters: ColumnFiltersState) => {
	const value = filters[0]?.value;
	return typeof value === "boolean" ? value : undefined;
};

export const useReceiptLimit = () =>
	useDefaultedQueryState("limit", useDefaultLimit());

export const useReceiptsTable = () => {
	const trpc = useTRPC();
	const [sort, setSort] = useQueryState("sort");
	const [filters, setFilters] = useQueryState("filters", { offset: 0 });
	const [limit, setLimit] = useReceiptLimit();
	const offsetState = useQueryState("offset");
	// Keep the search input mounted while the new results suspend.
	const deferredFilters = React.useDeferredValue(filters);
	const isFiltering =
		deferredFilters.query !== filters.query ||
		deferredFilters.ownedByMe !== filters.ownedByMe;
	const { data, isPending, onPageChange } = useCursorPaging(
		trpc.receipts.getPaged,
		{ limit, orderBy: sort, filters: deferredFilters },
		offsetState,
	);
	const ownedIds = useOwnedReceiptIds(isFiltering ? [] : data.items);
	const pagination = {
		pageIndex: Math.floor(offsetState[0] / limit),
		pageSize: limit,
	};
	const sorting = [{ id: "receipt", desc: sort === "date-desc" }];
	const columnFilters: ColumnFiltersState =
		filters.ownedByMe === undefined
			? []
			: [{ id: "receipt", value: filters.ownedByMe }];

	const table = useTable(
		{
			features,
			columns,
			data: data.items,
			getRowId: (receipt) => receipt.id,
			enableRowSelection: (row) => ownedIds.includes(row.original.id),
			state: {
				pagination,
				sorting,
				columnFilters,
				globalFilter: filters.query ?? "",
			},
			manualPagination: true,
			rowCount: data.count,
			onPaginationChange: (updater) => {
				const next = functionalUpdate(updater, pagination);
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
				const [next] = functionalUpdate(updater, sorting);
				setSort(next?.desc === false ? "date-asc" : "date-desc");
			},
			manualFiltering: true,
			onGlobalFilterChange: (updater: React.SetStateAction<string>) =>
				setFilters((prev) => ({
					...prev,
					query: functionalUpdate(updater, prev.query ?? ""),
				})),
			onColumnFiltersChange: (updater) =>
				setFilters((prev) => ({
					...prev,
					ownedByMe: getOwnership(functionalUpdate(updater, columnFilters)),
				})),
		},
		(state) => ({
			pagination: state.pagination,
			rowSelection: state.rowSelection,
		}),
	);
	return { table, isPending, isFiltering, ownedIds, filters };
};
