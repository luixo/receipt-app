import React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { FlexRender, filterFn_equals } from "@tanstack/react-table";
import { Trans, useTranslation } from "react-i18next";

import { HighlightText } from "~app/components/highlight-text";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useFormat } from "~app/hooks/use-format";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import type { Receipt } from "~app/trpc-types";
import { formatCurrency } from "~app/utils/currency";
import { getReceiptTotal } from "~app/utils/receipt";
import { useTRPC } from "~app/utils/trpc";
import { Badge } from "~components/badge";
import { Button } from "~components/button";
import { Checkbox } from "~components/checkbox";
import { Icon } from "~components/icons";
import { Link } from "~components/link";
import { Skeleton } from "~components/skeleton";
import { Text } from "~components/text";
import { Tooltip } from "~components/tooltip";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

import {
	ReceiptPreviewSyncIcon,
	skeletonReceiptPreviewSyncIcon,
} from "./receipt-preview-sync-icon";
import type {
	ReceiptColumn,
	ReceiptColumnDef,
	ReceiptRow,
} from "./use-receipts-table";

const ReceiptPreviewShape: React.FC<{
	children: ViewReactNode;
	isSelected?: boolean;
}> = ({ children, isSelected }) => (
	<View
		className={cn(
			"w-full overflow-hidden first-of-type:rounded-t-2xl last-of-type:rounded-b-2xl",
			isSelected ? "bg-accent/20" : undefined,
		)}
		testID="receipt-preview"
	>
		<View className="flex-row items-center gap-xs py-inset-xs">{children}</View>
	</View>
);

const DetailsShape: React.FC<{
	title: ViewReactNode;
	checkbox: ViewReactNode;
	infoTooltip?: React.ReactNode;
}> = ({ title, checkbox, infoTooltip }) => {
	const hasInfoTooltip = Boolean(infoTooltip);
	return (
		<View className="flex-row gap-xs">
			<View className="items-center justify-center">
				<View className="flex min-w-8 shrink-0 items-center justify-center">
					{checkbox}
				</View>
			</View>
			<View className="min-w-0 shrink truncate overflow-hidden p-inset-xs">
				{title}
			</View>
			<Tooltip
				content={infoTooltip}
				isDisabled={!hasInfoTooltip}
				className="box-content flex p-inset-xs"
				skipMobile
			>
				<Icon
					name="info"
					className={cn(
						"size-icon cursor-pointer self-center text-accent opacity-75",
						{ hidden: !hasInfoTooltip },
					)}
				/>
			</Tooltip>
		</View>
	);
};

const PreviewContext = React.createContext<
	{ receipt: Receipt; isSelected: boolean } | undefined
>(undefined);

const usePreview = () => {
	const preview = React.use(PreviewContext);
	if (!preview) {
		throw new Error("Receipt cells must be rendered inside ReceiptPreview");
	}
	return preview;
};

type RowProps = { row: ReceiptRow };

const ReceiptDetailsCell: React.FC<RowProps> = ({ row }) => {
	const { id, highlights, matchedItems } = row.original;
	const { receipt, isSelected } = usePreview();
	const { t } = useTranslation("receipts");
	const trpc = useTRPC();
	const lastMutationState = useTrpcMutationState<"receipts.remove">(
		trpc.receipts.remove.mutationKey(),
		(vars) => vars.id === id,
	);
	const isRemoving = lastMutationState?.status === "pending";
	const isOwner = receipt.selfPeerId === receipt.ownerPeerId;
	const emptyItems = receipt.items.filter(
		(item) => item.consumers.length === 0,
	);
	const title = (
		<View className="flex flex-row items-center gap-xs">
			<Tooltip
				content={t("receipt.emptyItems", { amount: emptyItems.length })}
				isDisabled={emptyItems.length === 0}
				skipMobile
			>
				<Badge
					color="warning"
					isInvisible={emptyItems.length === 0}
					className="translate-x-1/2 scale-75"
				>
					{highlights.length === 0 ? (
						<Text>{receipt.name}</Text>
					) : (
						<HighlightText intervals={highlights}>{receipt.name}</HighlightText>
					)}
				</Badge>
			</Tooltip>
			{isOwner ? (
				<Icon name="key" className="size-icon-xs text-accent" />
			) : null}
		</View>
	);
	return (
		<DetailsShape
			title={title}
			checkbox={
				<Checkbox
					isSelected={isSelected}
					onValueChange={
						isRemoving ? undefined : (selected) => row.toggleSelected(selected)
					}
					isDisabled={isRemoving}
					variant="secondary"
				/>
			}
			infoTooltip={
				matchedItems.length === 0 ? null : (
					<View>
						{matchedItems.map(({ id: itemId, highlights: itemHighlights }) => {
							const matchedItem = receipt.items.find(
								(item) => item.id === itemId,
							);
							if (!matchedItem) {
								return (
									<Text key={itemId}>{t("receipt.matchedItem.notFound")}</Text>
								);
							}
							return (
								<Text key={itemId}>
									{/* This casting intentional, text can be rendered inside text */}
									{/* It's a rare case so once-in-a-while casting is cheaper than expanding Text children type */}
									{
										(
											<Trans
												t={t}
												i18nKey="receipt.matchedItem.found"
												components={{
													name: (
														<HighlightText intervals={itemHighlights}>
															{matchedItem.name}
														</HighlightText>
													),
												}}
											/>
										) as unknown as string
									}
								</Text>
							);
						})}
					</View>
				)
			}
		/>
	);
};

const ReceiptHeader = () => {
	const { t } = useTranslation("receipts");
	return <Text className="p-inset-xs">{t("list.table.receipt")}</Text>;
};

const DateHeader: React.FC<{ column?: ReceiptColumn }> = ({ column }) => {
	const { t } = useTranslation("receipts");
	const newestFirst = column?.getIsSorted() !== "asc";
	return (
		<Button
			size="sm"
			variant="ghost"
			isDisabled={!column}
			onPress={() => column?.toggleSorting()}
			title={
				newestFirst
					? t("list.sorting.newestFirst")
					: t("list.sorting.oldestFirst")
			}
			endContent={
				<Icon
					name={newestFirst ? "sort-down" : "sort-up"}
					className="size-icon-sm"
				/>
			}
		>
			{t("receipt.form.issued.label")}
		</Button>
	);
};

const DateCell = () => {
	const { receipt } = usePreview();
	const { formatPlainDate } = useFormat();
	return (
		<Text className="text-sm text-muted">
			{formatPlainDate(receipt.issued)}
		</Text>
	);
};

const SumHeader = () => {
	const { t } = useTranslation("receipts");
	return <Text>{t("list.table.sum")}</Text>;
};

const ReceiptSumCell = () => {
	const { receipt } = usePreview();
	const locale = useLocale();
	const sum = getReceiptTotal(receipt.items);
	return (
		<Text className="font-medium">
			{formatCurrency(locale, receipt.currencyCode, sum)}
		</Text>
	);
};

const SyncCell = () => (
	<ReceiptPreviewSyncIcon receipt={usePreview().receipt} />
);

export const receiptColumns = [
	{
		id: "receipt",
		header: ReceiptHeader,
		cell: ReceiptDetailsCell,
		filterFn: filterFn_equals,
		meta: {
			className: "min-w-56 flex-1",
			skeleton: (
				<DetailsShape
					title={<Skeleton className="h-5 w-32 rounded-sm" />}
					checkbox={<Checkbox isDisabled variant="secondary" />}
				/>
			),
		},
	},
	{
		id: "date",
		header: DateHeader,
		cell: DateCell,
		sortDescFirst: true,
		meta: {
			className: "w-28 shrink-0 items-center",
			skeleton: <Skeleton className="h-4 w-20 rounded-sm" />,
		},
	},
	{
		id: "sum",
		header: SumHeader,
		cell: ReceiptSumCell,
		meta: {
			className: "w-40 shrink-0 items-end p-inset-xs",
			skeleton: <Skeleton className="h-5 w-16 rounded-sm" />,
		},
	},
	{
		id: "sync",
		header: () => null,
		cell: SyncCell,
		meta: {
			className: "w-icon-2xl shrink-0 items-center",
			skeleton: skeletonReceiptPreviewSyncIcon,
		},
	},
] satisfies ReceiptColumnDef[];

export const ReceiptPreviewSkeleton = () => (
	<ReceiptPreviewShape>
		{receiptColumns.map(({ id, meta }) => (
			<View key={id} className={meta.className}>
				{meta.skeleton}
			</View>
		))}
	</ReceiptPreviewShape>
);

export const ReceiptPreview = suspendedFallback<RowProps>(
	({ row }) => {
		const trpc = useTRPC();
		const { data: receipt } = useSuspenseQuery(
			trpc.receipts.get.queryOptions({ id: row.original.id }),
		);
		const isSelected = row.getIsSelected();
		const preview = React.useMemo(
			() => ({ receipt, isSelected }),
			[receipt, isSelected],
		);
		return (
			<Link
				to="/receipts/$id"
				params={{ id: receipt.id }}
				className="text-foreground"
			>
				<PreviewContext value={preview}>
					<ReceiptPreviewShape isSelected={isSelected}>
						{row.getAllCells().map((cell) => (
							<View
								key={cell.id}
								className={cell.column.columnDef.meta?.className}
							>
								<FlexRender cell={cell} />
							</View>
						))}
					</ReceiptPreviewShape>
				</PreviewContext>
			</Link>
		);
	},
	<ReceiptPreviewSkeleton />,
);
