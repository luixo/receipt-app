import React from "react";

import { SearchBar } from "~app/components/search-bar";
import { LimitOption } from "~app/features/settings/limit-options";
import type { SearchParamStateDefaulted } from "~app/utils/navigation";
import { DEFAULT_LIMIT } from "~app/utils/validation";
import { Checkbox } from "~components/checkbox";
import { Pagination } from "~components/pagination";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

type ShapeProps<T> = {
	limit: number;
	totalCount: number;
	offset: number;
	onLimitChange?: (selected: number) => void;
	onPageChange?: (selected: number) => void;
	isDisabled?: boolean;
	selection?: {
		items: T[];
		selectedItems: T[];
		setSelectedItems: React.Dispatch<React.SetStateAction<T[]>>;
	};
	search?: React.ComponentProps<typeof SearchBar>;
	endContent?: ViewReactNode;
};

// Generic component has to be a function
// oxlint-disable-next-line func-style react/function-component-definition
function PaginationBlockShape<T>({
	limit,
	totalCount,
	offset,
	onLimitChange,
	onPageChange,
	isDisabled,
	selection,
	endContent,
	search,
}: ShapeProps<T>) {
	const selectedStatus = selection
		? selection.selectedItems.length === selection.items.length
			? "selected-full"
			: selection.selectedItems.length === 0
				? "empty"
				: "selected-partial"
		: undefined;

	const [searchInput, setSearchInput] = React.useState(search?.value ?? "");
	const searchBar = search ? (
		<SearchBar
			{...search}
			value={searchInput}
			onValueChange={(value) => {
				setSearchInput(value);
				search.onValueChange(value);
			}}
		/>
	) : null;

	return (
		<>
			<View
				className={cn(
					"flex flex-col-reverse items-end gap-md sm:flex-row sm:justify-end",
					{
						"sm:justify-between": totalCount > limit,
					},
				)}
				testID="pagination-block"
			>
				<View className="flex w-full flex-row items-center justify-between gap-xs sm:w-auto">
					{selection && selection.items.length !== 0 ? (
						<View className="flex items-center justify-center p-inset-xs">
							<Checkbox
								isSelected={selectedStatus !== "empty"}
								isIndeterminate={selectedStatus === "selected-partial"}
								onValueChange={() =>
									selection.setSelectedItems((previous) => {
										const otherPages = previous.filter(
											(item) => !selection.items.includes(item),
										);
										return selectedStatus === "selected-full"
											? otherPages
											: [...otherPages, ...selection.items];
									})
								}
								variant="secondary"
							/>
						</View>
					) : null}
					{totalCount > limit ? (
						<Pagination
							className="self-center"
							isDisabled={isDisabled}
							total={Math.ceil(totalCount / limit)}
							page={totalCount === 0 ? 0 : offset / limit + 1}
							onChange={onPageChange}
						/>
					) : searchBar ? (
						<View className="block sm:hidden">{searchBar}</View>
					) : null}
				</View>
				<View className="flex flex-1 flex-row items-center justify-end gap-xs">
					{searchBar ? (
						<View
							className={cn(
								totalCount <= limit ? "hidden sm:flex" : "flex sm:hidden",
							)}
						>
							{searchBar}
						</View>
					) : null}
					{totalCount > 0 ? endContent : null}
					{totalCount <= DEFAULT_LIMIT ? null : (
						<LimitOption
							limit={limit}
							onChange={onLimitChange}
							isDisabled={isDisabled}
						/>
					)}
				</View>
			</View>
			{searchBar ? (
				<View
					className={cn("hidden", totalCount > limit ? "sm:block" : undefined)}
				>
					{searchBar}
				</View>
			) : null}
		</>
	);
}

export const PaginationBlockSkeleton: React.FC<{ limit: number }> = ({
	limit,
}) => (
	<PaginationBlockShape limit={limit} offset={0} totalCount={50} isDisabled />
);

type Props<T> = Omit<ShapeProps<T>, "onLimitChange" | "onPageChange"> & {
	setLimit: SearchParamStateDefaulted<"/_protected/debts/", "limit">[1];
	onPageChange: (page: number) => void;
};

// Generic component has to be a function
// oxlint-disable-next-line func-style react/function-component-definition
export function PaginationBlock<T>({
	totalCount,
	setLimit,
	...props
}: Props<T>) {
	return totalCount || props.search ? (
		<PaginationBlockShape<T>
			totalCount={totalCount}
			onLimitChange={setLimit}
			{...props}
		/>
	) : null;
}
