import React from "react";

import { useDebouncedCallback } from "@tanstack/react-pacer";
import { useMutation, useQueries } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";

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
import type { ReceiptId } from "~db/ids";
import { options as receiptsRemoveOptions } from "~mutations/receipts/remove";

import { ReceiptPreview, ReceiptPreviewSkeleton } from "./receipt-preview";

const SEARCH_UPDATE_DEBOUNCE = 1000;

const ReceiptsWrapper: React.FC<{ children: ViewReactNode }> = ({
	children,
}) => {
	const { t } = useTranslation("receipts");
	return (
		<>
			<View className="flex-row gap-xs">
				<View className="flex-8 p-inset-xs">
					<Text>{t("list.table.receipt")}</Text>
				</View>
				<View className="flex-2 p-inset-xs">
					<Text className="self-end">{t("list.table.sum")}</Text>
				</View>
				<View className="hidden flex-1 p-inset-xs sm:flex" />
			</View>
			<Divider />
			<View>{children}</View>
		</>
	);
};

const RemoveReceiptsButton: React.FC<{
	receiptIds: ReceiptId[];
	selectedReceiptIds: ReceiptId[];
	setSelectedReceiptIds: React.Dispatch<React.SetStateAction<ReceiptId[]>>;
}> = ({ selectedReceiptIds, setSelectedReceiptIds, receiptIds }) => {
	const { t } = useTranslation("receipts");
	const trpc = useTRPC();
	const { mutate } = useMutation(
		trpc.receipts.remove.mutationOptions(
			useTrpcMutationOptions(receiptsRemoveOptions, {
				onSuccess: (_, { id }) =>
					setSelectedReceiptIds((ids) => ids.filter((item) => item !== id)),
			}),
		),
	);
	const pending = useTrpcMutationStates<"receipts.remove">(
		trpc.receipts.remove.mutationKey(),
		({ id }, mutation) =>
			mutation.state.status === "pending" && receiptIds.includes(id),
	);
	const onRemoveSelected = React.useCallback(() => {
		for (const id of receiptIds) {
			if (selectedReceiptIds.includes(id)) {
				mutate({ id });
			}
		}
	}, [mutate, receiptIds, selectedReceiptIds]);
	if (receiptIds.length === 0) {
		return null;
	}
	return (
		<RemoveButton
			aria-label={t("list.removeSelectedButton")}
			onRemove={onRemoveSelected}
			mutation={{ isPending: pending.length !== 0 }}
			isIconOnly
			isDisabled={selectedReceiptIds.length === 0}
			noConfirm={selectedReceiptIds.length < 2}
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
		const [selectedReceiptIds, setSelectedReceiptIds] = React.useState<
			ReceiptId[]
		>([]);
		const receiptIds = useQueries({
			queries: data.items.map(({ id }) =>
				trpc.receipts.get.queryOptions({ id }, { enabled: false }),
			),
			combine: (queries) =>
				queries.flatMap(({ data: receipt }) =>
					receipt && receipt.selfPeerId === receipt.ownerPeerId
						? [receipt.id]
						: [],
				),
		});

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

		const pageSelection = receiptIds.filter((id) =>
			selectedReceiptIds.includes(id),
		);
		return (
			<>
				<PaginationBlock
					totalCount={data.count}
					limit={limit}
					setLimit={setLimit}
					offset={offsetState[0]}
					onPageChange={onPageChange}
					selection={{
						items: receiptIds,
						selectedItems: pageSelection,
						setSelectedItems: setSelectedReceiptIds,
					}}
					search={{
						onValueChange: debounceUpdateFiltersQuery,
						value: filters.query ?? "",
					}}
					endContent={
						<RemoveReceiptsButton
							selectedReceiptIds={pageSelection}
							setSelectedReceiptIds={setSelectedReceiptIds}
							receiptIds={receiptIds}
						/>
					}
				/>
				{data.count ? (
					<SuspendedOverlay isPending={isPending}>
						<ReceiptsWrapper>
							{data.items.map(({ id, highlights, matchedItems }) => (
								<ReceiptPreview
									key={id}
									id={id}
									highlights={highlights}
									filterQuery={filters.query || ""}
									matchedItems={matchedItems}
									isSelected={selectedReceiptIds.includes(id)}
									onValueChange={(nextSelected) =>
										setSelectedReceiptIds((prevSelected) =>
											nextSelected
												? [...prevSelected, id]
												: prevSelected.filter(
														(lookupValue) => lookupValue !== id,
													),
										)
									}
								/>
							))}
						</ReceiptsWrapper>
					</SuspendedOverlay>
				) : (
					<Text variant="h3" className="text-center">
						{t("list.noResults")}
					</Text>
				)}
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
