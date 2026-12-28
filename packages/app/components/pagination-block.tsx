import type React from "react";

import { SearchBar } from "~app/components/search-bar";
import { LimitOption } from "~app/features/settings/limit-options";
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
		isDisabled?: boolean;
		items: T[];
		selectedItems: T[];
		setSelectedItems: React.Dispatch<React.SetStateAction<T[]>>;
	};
	search?: React.ComponentProps<typeof SearchBar>;
	endContent?: ViewReactNode;
};

// Generic component has to be a function
// oxlint-disable-next-line func-style react/function-component-definition
function SelectionCheckbox<T>({
	isDisabled,
	items,
	selectedItems,
	setSelectedItems,
}: NonNullable<ShapeProps<T>["selection"]>) {
	const allSelected = selectedItems.length === items.length;
	return (
		<View className="flex items-center justify-center p-inset-xs">
			<Checkbox
				isDisabled={isDisabled}
				isSelected={selectedItems.length !== 0}
				isIndeterminate={selectedItems.length !== 0 && !allSelected}
				onValueChange={() =>
					setSelectedItems((previous) => {
						const otherPages = previous.filter((item) => !items.includes(item));
						return allSelected ? otherPages : [...otherPages, ...items];
					})
				}
				variant="secondary"
			/>
		</View>
	);
}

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
	const hasPages = totalCount > limit;
	const pagedSearch = search && hasPages;
	const fullWidthPager = !search || hasPages;
	const checkbox = selection?.items.length ? (
		<SelectionCheckbox {...selection} />
	) : null;
	const actions = (
		<View
			className={cn(
				"flex flex-row items-center justify-end gap-xs",
				search ? (hasPages ? "sm:flex-1" : "w-full sm:w-auto") : "flex-1",
				totalCount === 0 && "sm:hidden",
			)}
		>
			{endContent}
			{totalCount <= DEFAULT_LIMIT ? null : (
				<LimitOption
					limit={limit}
					onChange={onLimitChange}
					isDisabled={isDisabled}
				/>
			)}
		</View>
	);

	return (
		<View
			className={cn(
				"flex items-end gap-md sm:flex-row sm:justify-end",
				search
					? "flex-row flex-wrap-reverse items-center gap-x-xs sm:flex-wrap sm:items-end"
					: "flex-col-reverse",
				pagedSearch && "flex-row-reverse",
				hasPages && "sm:justify-between",
			)}
			testID="pagination-block"
		>
			{fullWidthPager ? (
				<View className="flex w-full flex-row items-center justify-between gap-xs sm:w-auto">
					{checkbox}
					{hasPages ? (
						<Pagination
							className="self-center"
							isDisabled={isDisabled}
							total={Math.ceil(totalCount / limit)}
							page={offset / limit + 1}
							onChange={onPageChange}
						/>
					) : null}
				</View>
			) : (
				checkbox
			)}
			{/* Move the actions around the same input as the pager appears or disappears. */}
			{pagedSearch ? actions : null}
			{search ? (
				<View
					className={cn(
						"min-w-0 flex-1 self-center sm:flex-none",
						hasPages ? "sm:w-full" : "items-start sm:ml-auto",
					)}
				>
					<SearchBar {...search} />
				</View>
			) : null}
			{pagedSearch ? null : actions}
		</View>
	);
}

export const PaginationBlockSkeleton: React.FC<{ limit: number }> = ({
	limit,
}) => (
	<PaginationBlockShape limit={limit} offset={0} totalCount={50} isDisabled />
);

type Props<T> = Omit<ShapeProps<T>, "onLimitChange" | "onPageChange"> & {
	setLimit: (limit: number) => void;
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
