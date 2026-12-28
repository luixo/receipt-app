import React from "react";

import {
	functionalUpdate,
	rowPaginationFeature,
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

const features = tableFeatures({ rowPaginationFeature });
const columns = [{ id: "receipt" }];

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

	const table = useTable(
		{
			features,
			columns,
			data: data.items,
			getRowId: (receipt) => receipt.id,
			state: { pagination },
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
		},
		(state) => ({
			pagination: state.pagination,
		}),
	);
	return {
		table,
		isPending,
		isFiltering,
		ownedIds,
		filters,
		setFilters,
		sort,
		setSort,
	};
};
