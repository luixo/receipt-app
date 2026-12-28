import React from "react";

import { useMutation } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";

import { EmptyCard } from "~app/components/empty-card";
import {
	PaginationBlock,
	PaginationBlockSkeleton,
} from "~app/components/pagination-block";
import { SuspendedOverlay } from "~app/components/pagination-overlay";
import { RemoveButton } from "~app/components/remove-button";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { getPathHooks } from "~app/hooks/navigation";
import { useCursorPaging } from "~app/hooks/use-cursor-paging";
import { useDebouncedSearch } from "~app/hooks/use-debounced-search";
import { useDefaultLimit } from "~app/hooks/use-default-limit";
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
import type { ReceiptId } from "~db/ids";
import { options as receiptsRemoveOptions } from "~mutations/receipts/remove";

import { ReceiptHeader } from "./receipt-header";
import { ReceiptPreview, ReceiptPreviewSkeleton } from "./receipt-preview";
import { useOwnedReceiptIds } from "./use-owned-receipt-ids";

const SEARCH_UPDATE_DEBOUNCE = 1000;
const { useQueryState, useDefaultedQueryState } = getPathHooks(
	"/_protected/receipts/",
);
const useReceiptLimit = () =>
	useDefaultedQueryState("limit", useDefaultLimit());

const ReceiptsWrapper: React.FC<{
	header?: ViewReactNode;
	children: ViewReactNode;
}> = ({ header, children }) => (
	<ScrollView
		horizontal
		contentContainerClassName="grow"
		testID="receipt-table"
	>
		<View className="grow gap-xs">
			{header ?? <ReceiptHeader />}
			<Divider />
			<View>{children}</View>
		</View>
	</ScrollView>
);

const ReceiptsSkeleton: React.FC<{ limit: number }> = ({ limit }) => (
	<SuspendedOverlay isPending>
		<ReceiptsWrapper>
			{Array.from({ length: limit }).map((_, index) => (
				// oxlint-disable-next-line react/no-array-index-key
				<ReceiptPreviewSkeleton key={index} />
			))}
		</ReceiptsWrapper>
	</SuspendedOverlay>
);

const RemoveReceiptsButton: React.FC<{
	ownedIds: ReceiptId[];
	selectedIds: ReceiptId[];
	onRemoved: (id: ReceiptId) => void;
}> = ({ ownedIds, selectedIds, onRemoved }) => {
	const { t } = useTranslation("receipts");
	const trpc = useTRPC();
	const { mutate } = useMutation(
		trpc.receipts.remove.mutationOptions(
			useTrpcMutationOptions(receiptsRemoveOptions, {
				onSuccess: (_, { id }) => onRemoved(id),
			}),
		),
	);
	const pending = useTrpcMutationStates<"receipts.remove">(
		trpc.receipts.remove.mutationKey(),
		({ id }, mutation) =>
			mutation.state.status === "pending" && ownedIds.includes(id),
	);
	const onRemoveSelected = React.useCallback(() => {
		for (const id of selectedIds) {
			mutate({ id });
		}
	}, [mutate, selectedIds]);
	if (ownedIds.length === 0) {
		return null;
	}
	return (
		<RemoveButton
			aria-label={t("list.removeSelectedButton")}
			onRemove={onRemoveSelected}
			mutation={{ isPending: pending.length !== 0 }}
			isIconOnly
			isDisabled={selectedIds.length === 0}
			noConfirm={selectedIds.length < 2}
		/>
	);
};

export const Receipts = suspendedFallback(
	() => {
		const { t } = useTranslation("receipts");
		const trpc = useTRPC();
		const [sort, setSort] = useQueryState("sort");
		const [currentFilters, setFilters] = useQueryState("filters", {
			offset: 0,
		});
		const [limit, setLimit] = useReceiptLimit();
		const offsetState = useQueryState("offset");
		const [search, setSearch] = useDebouncedSearch(
			currentFilters.query ?? "",
			(query) => setFilters((prev) => ({ ...prev, query })),
			SEARCH_UPDATE_DEBOUNCE,
		);
		// Keep the search input mounted while the new results suspend.
		const filters = React.useDeferredValue(currentFilters);
		const isFiltering =
			filters.query !== currentFilters.query ||
			filters.ownedByMe !== currentFilters.ownedByMe;
		const { data, onPageChange, isPending } = useCursorPaging(
			trpc.receipts.getPaged,
			{ limit, orderBy: sort, filters },
			offsetState,
		);
		const [selection, setSelection] = React.useState<ReceiptId[]>([]);
		const ownedIds = useOwnedReceiptIds(isFiltering ? [] : data.items);

		if (!data.count && !filters.query && filters.ownedByMe === undefined) {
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

		const selectedIds = ownedIds.filter((id) => selection.includes(id));
		const header = (
			<ReceiptHeader
				newestFirst={sort === "date-desc"}
				onSort={() => setSort(sort === "date-desc" ? "date-asc" : "date-desc")}
				ownedByMe={filters.ownedByMe}
				onOwnershipChange={(ownedByMe) =>
					setFilters((prev) => ({ ...prev, ownedByMe }))
				}
			/>
		);
		return (
			<>
				<PaginationBlock
					totalCount={data.count}
					isDisabled={isFiltering}
					limit={limit}
					setLimit={setLimit}
					offset={offsetState[0]}
					onPageChange={onPageChange}
					selection={{
						items: ownedIds,
						selectedItems: selectedIds,
						setSelectedItems: setSelection,
					}}
					search={{ value: search, onValueChange: setSearch }}
					endContent={
						<RemoveReceiptsButton
							ownedIds={ownedIds}
							selectedIds={selectedIds}
							onRemoved={(id) =>
								setSelection((ids) => ids.filter((item) => item !== id))
							}
						/>
					}
				/>
				{isFiltering ? (
					<ReceiptsSkeleton limit={limit} />
				) : (
					<SuspendedOverlay isPending={isPending}>
						<ReceiptsWrapper header={header}>
							{data.items.map((entry) => (
								<ReceiptPreview
									key={entry.id}
									entry={entry}
									isSelected={selection.includes(entry.id)}
									onValueChange={(selected) =>
										setSelection((ids) =>
											selected
												? [...ids, entry.id]
												: ids.filter((id) => id !== entry.id),
										)
									}
								/>
							))}
						</ReceiptsWrapper>
						{data.count === 0 ? (
							<Text variant="h3" className="text-center">
								{t("list.noResults")}
							</Text>
						) : null}
					</SuspendedOverlay>
				)}
			</>
		);
	},
	() => {
		const [limit] = useReceiptLimit();
		return (
			<>
				<PaginationBlockSkeleton limit={limit} />
				<ReceiptsSkeleton limit={limit} />
			</>
		);
	},
);
