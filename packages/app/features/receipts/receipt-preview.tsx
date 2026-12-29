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
import { getItemTotal } from "~app/utils/receipt-item";
import { skeletonSamples } from "~app/utils/skeleton-samples";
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
import { CURRENCY_CODES } from "~utils/currency-data";
import { useRng } from "~utils/random";

import { ReceiptColumns } from "./receipt-columns";
import {
	ReceiptPreviewSyncIcon,
	skeletonReceiptPreviewSyncIcon,
} from "./receipt-preview-sync-icon";

const ReceiptPreviewShape: React.FC<{
	title: ViewReactNode;
	checkbox: ViewReactNode;
	sum: ViewReactNode;
	icon: ViewReactNode;
	infoTooltip?: React.ReactNode;
	isSelected?: boolean;
}> = ({ title, checkbox, sum, icon, isSelected, infoTooltip }) => {
	const hasInfoTooltip = Boolean(infoTooltip);
	return (
		<View
			className={cn(
				"w-full overflow-hidden py-inset-xs first-of-type:rounded-t-2xl last-of-type:rounded-b-2xl",
				isSelected ? "bg-accent/20" : undefined,
			)}
			testID="receipt-preview"
		>
			<ReceiptColumns sum={sum} sync={icon}>
				<View className="flex-row items-start gap-xs">
					<View className="size-icon-lg shrink-0 items-center justify-center">
						{checkbox}
					</View>
					<View className="min-w-0 shrink truncate overflow-hidden px-inset-xs">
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
			</ReceiptColumns>
		</View>
	);
};

export const ReceiptPreviewSkeleton = () => {
	const locale = useLocale();
	const rng = useRng();
	// oxlint-disable-next-line typescript/no-non-null-assertion
	const currencyCode = CURRENCY_CODES.at(rng(0, CURRENCY_CODES.length - 1))!;
	const amount = formatCurrency(
		locale,
		currencyCode,
		skeletonSamples.amount(rng, currencyCode),
	);
	return (
		<ReceiptPreviewShape
			title={
				<>
					<View className="min-h-icon-lg justify-center">
						<SkeletonText sample={skeletonSamples.note} />
					</View>
					<SkeletonText variant="body-xs" sample="02/29/2024" />
				</>
			}
			checkbox={<Checkbox isDisabled variant="secondary" />}
			sum={<SkeletonText textClassName="font-medium" sample={amount} />}
			icon={skeletonReceiptPreviewSyncIcon}
		/>
	);
};

export const ReceiptPreview = suspendedFallback<{
	entry: ReceiptPageEntry;
	isPagePending: boolean;
	isSelected: boolean;
	onValueChange: (nextValue: boolean) => void;
}>(
	({ entry, isPagePending, isSelected: selected, onValueChange }) => {
		const { id, highlights, matchedItems } = entry;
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
		const locale = useLocale();
		const isOwner = receipt.selfPeerId === receipt.ownerPeerId;
		const isDisabled =
			isPagePending || !isOwner || lastMutationState?.status === "pending";
		const isSelected = isOwner && selected;
		const emptyItems = receipt.items.filter(
			(item) => item.consumers.length === 0,
		);
		const title = (
			<>
				<View className="min-h-icon-lg flex-row items-center gap-xs">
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
				<Text variant="body-xs" className="text-muted">
					{formatPlainDate(receipt.issued)}
				</Text>
			</>
		);
		const sum = receipt.items.reduce(
			(total, item) => total + getItemTotal(item),
			0n,
		);
		return (
			<Link
				to="/receipts/$id"
				params={{ id: receipt.id }}
				className="text-foreground"
			>
				<ReceiptPreviewShape
					isSelected={isSelected}
					title={title}
					checkbox={
						<Checkbox
							isSelected={isSelected}
							onValueChange={isDisabled ? undefined : onValueChange}
							isDisabled={isDisabled}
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
