import React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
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
import type { ReceiptRow } from "./receipts";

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
		<View className="flex-row justify-between gap-xs">{children}</View>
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
			<View className="min-w-0 truncate overflow-hidden p-inset-xs">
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

const SumShape: React.FC<{ sum: ViewReactNode; icon: ViewReactNode }> = ({
	sum,
	icon,
}) => (
	<View className="flex-row gap-xs">
		<View className="flex-row justify-end self-center p-inset-xs text-right">
			{sum}
		</View>
		<View className="hidden flex-row items-center justify-center p-inset-xs sm:flex">
			{icon}
		</View>
	</View>
);

export const ReceiptPreviewSkeleton = () => (
	<ReceiptPreviewShape>
		<DetailsShape
			title={
				<View className="flex flex-col items-start gap-2xs">
					<Skeleton className="h-5 w-48 rounded-sm" />
					<Skeleton className="h-4 w-14 rounded-sm" />
				</View>
			}
			checkbox={<Checkbox isDisabled variant="secondary" />}
		/>
		<SumShape
			sum={<Skeleton className="h-5 w-16 rounded-sm" />}
			icon={skeletonReceiptPreviewSyncIcon}
		/>
	</ReceiptPreviewShape>
);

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

export const ReceiptPreview = suspendedFallback<
	RowProps & { children: ViewReactNode }
>(
	({ row, children }) => {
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
						{children}
					</ReceiptPreviewShape>
				</PreviewContext>
			</Link>
		);
	},
	<ReceiptPreviewSkeleton />,
);

export const ReceiptDetailsCell: React.FC<RowProps> = ({ row }) => {
	const { id, highlights, matchedItems } = row.original;
	const { receipt, isSelected } = usePreview();
	const { t } = useTranslation("receipts");
	const trpc = useTRPC();
	const { formatPlainDate } = useFormat();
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
		<>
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
							<HighlightText intervals={highlights}>
								{receipt.name}
							</HighlightText>
						)}
					</Badge>
				</Tooltip>
				{isOwner ? (
					<Icon name="key" className="size-icon-xs text-accent" />
				) : null}
			</View>
			<Text className="text-xs text-muted">
				{formatPlainDate(receipt.issued)}
			</Text>
		</>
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

export const ReceiptSumCell = () => {
	const { receipt } = usePreview();
	const locale = useLocale();
	const sum = getReceiptTotal(receipt.items);
	return (
		<SumShape
			sum={
				<Text className="font-medium">
					{formatCurrency(locale, receipt.currencyCode, sum)}
				</Text>
			}
			icon={<ReceiptPreviewSyncIcon receipt={receipt} />}
		/>
	);
};
