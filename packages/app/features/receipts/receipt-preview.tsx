import type React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";

import { HighlightText } from "~app/components/highlight-text";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useFormat } from "~app/hooks/use-format";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import type { ReceiptPageEntry } from "~app/trpc-types";
import { formatCurrency } from "~app/utils/currency";
import { getReceiptTotal } from "~app/utils/receipt";
import { useTRPC } from "~app/utils/trpc";
import { Badge } from "~components/badge";
import { Checkbox } from "~components/checkbox";
import { Icon } from "~components/icons";
import { Link } from "~components/link";
import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import { Tooltip } from "~components/tooltip";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";
import type { ReceiptId } from "~db/ids";
import type { Interval } from "~utils/array";

import {
	ReceiptPreviewSyncIcon,
	skeletonReceiptPreviewSyncIcon,
} from "./receipt-preview-sync-icon";

const ReceiptPreviewShape: React.FC<
	{
		title: ViewReactNode;
		checkbox: ViewReactNode;
		sum: ViewReactNode;
		icon: ViewReactNode;
		loading?: boolean;
		infoTooltip?: React.ReactNode;
	} & React.ComponentProps<typeof View>
> = ({
	title,
	checkbox,
	sum,
	icon,
	loading,
	className,
	infoTooltip,
	...props
}) => {
	const hasInfoTooltip = Boolean(infoTooltip);
	const checkboxComponent = (
		<View className="flex min-w-8 shrink-0 items-center justify-center">
			{checkbox}
		</View>
	);
	return (
		<View
			className={cn(
				"w-full overflow-hidden first-of-type:rounded-t-2xl last-of-type:rounded-b-2xl",
				className,
			)}
			testID="receipt-preview"
			{...props}
		>
			<View className="flex-row justify-between gap-xs">
				<View className={cn("flex-row gap-xs", loading && "min-w-0 flex-1")}>
					<View className="items-center justify-center">
						{checkboxComponent}
					</View>
					<View
						className={cn(
							"min-w-0 truncate overflow-hidden p-inset-xs",
							loading && "grow",
						)}
					>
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
				<View className="flex-row gap-xs">
					<View className="flex-row justify-end self-center p-inset-xs text-right">
						{sum}
					</View>
					<View className="hidden flex-row items-center justify-center p-inset-xs sm:flex">
						{icon}
					</View>
				</View>
			</View>
		</View>
	);
};

export const ReceiptPreviewSkeleton = () => (
	<ReceiptPreviewShape
		loading
		title={
			<View className="gap-2xs">
				<SkeletonText />
				<SkeletonText
					className="self-start"
					textClassName="text-xs"
					sample="00/00/0000"
				/>
			</View>
		}
		checkbox={<Checkbox isDisabled variant="secondary" />}
		sum={<SkeletonText sample="0.00 USD" />}
		icon={skeletonReceiptPreviewSyncIcon}
	/>
);

export const ReceiptPreview = suspendedFallback<{
	id: ReceiptId;
	highlights: Interval[];
	isSelected: boolean;
	onValueChange: (nextValue: boolean) => void;
	matchedItems: ReceiptPageEntry["matchedItems"];
	filterQuery: string;
}>(
	({
		id,
		highlights,
		isSelected,
		onValueChange,
		matchedItems,
		filterQuery,
	}) => {
		const { t } = useTranslation("receipts");
		const trpc = useTRPC();
		const { data: receipt } = useSuspenseQuery(
			trpc.receipts.get.queryOptions({ id }),
		);
		const { formatPlainDate } = useFormat();
		const lastMutationState = useTrpcMutationState<"receipts.remove">(
			trpc.receipts.remove.mutationKey(),
			(vars) => vars.id === id,
		);
		const isRemoving = lastMutationState?.status === "pending";
		const locale = useLocale();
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
							{filterQuery ? (
								<HighlightText intervals={highlights}>
									{receipt.name}
								</HighlightText>
							) : (
								<Text>{receipt.name}</Text>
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
		const sum = getReceiptTotal(receipt.items);
		return (
			<Link
				to="/receipts/$id"
				params={{ id: receipt.id }}
				className="text-foreground"
			>
				<ReceiptPreviewShape
					className={isSelected ? "bg-accent/20" : undefined}
					title={title}
					checkbox={
						<Checkbox
							isSelected={isSelected}
							onValueChange={isRemoving ? undefined : onValueChange}
							isDisabled={isRemoving}
							variant="secondary"
						/>
					}
					infoTooltip={
						matchedItems.length === 0 ? null : (
							<View>
								{matchedItems.map(
									({ id: itemId, highlights: itemHighlights }) => {
										const matchedItem = receipt.items.find(
											(item) => item.id === itemId,
										);
										if (!matchedItem) {
											return (
												<Text key={itemId}>
													{t("receipt.matchedItem.notFound")}
												</Text>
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
									},
								)}
							</View>
						)
					}
					sum={
						<Text className="font-medium">
							{formatCurrency(locale, receipt.currencyCode, sum)}
						</Text>
					}
					icon={<ReceiptPreviewSyncIcon receipt={receipt} />}
				/>
			</Link>
		);
	},
	<ReceiptPreviewSkeleton />,
);
