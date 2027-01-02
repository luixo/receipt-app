import type React from "react";

import { useFormat } from "~app/hooks/use-format";
import { useLocale } from "~app/hooks/use-locale";
import type { DebtIntention as DebtIntentionType } from "~app/trpc-types";
import { formatCurrency } from "~app/utils/currency";
import { skeletonSamples } from "~app/utils/skeleton-samples";
import { Card } from "~components/card";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";
import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";
import { absBigInt } from "~utils/bigint";
import { CURRENCY_CODES } from "~utils/currency-data";
import { useRng } from "~utils/random";

export const SkeletonDebtIntention: React.FC<{ children?: ViewReactNode }> = ({
	children,
}) => {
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
		<Card bodyClassName="gap-md">
			<View className="flex-row gap-xs">
				<SkeletonText sample={amount} />
				<SkeletonText sample="02/29/2024" />
			</View>
			<View className="flex-row items-center gap-xs">
				<SkeletonText sample={skeletonSamples.note} />
			</View>
			<View className="flex-row justify-between">
				<View className="flex-1 flex-row gap-2xs">
					<Icon name="sync" className="size-icon" />
					<SkeletonText sample="02/29/2024, 12:30 PM" />
				</View>
				<View className="hidden md:flex">{children}</View>
			</View>
			<View className="self-end md:hidden">{children}</View>
		</Card>
	);
};

type Props = {
	intention: DebtIntentionType;
	children?: ViewReactNode;
	testID?: string;
};

export const DebtIntention: React.FC<Props> = ({
	intention,
	children,
	testID,
}) => {
	const { formatPlainDate, formatZonedDateTime } = useFormat();
	const locale = useLocale();
	const intentionDataComponent = (
		<View className="flex-row gap-xs">
			<Text className={intention.amount >= 0 ? "text-success" : "text-danger"}>
				{formatCurrency(
					locale,
					intention.currencyCode,
					absBigInt(intention.amount),
				)}
			</Text>
			<Text>{formatPlainDate(intention.timestamp)}</Text>
		</View>
	);
	return (
		<Card bodyClassName="gap-md" testID={testID}>
			{intention.current ? (
				<View className="flex-col gap-xs sm:flex-row sm:flex-wrap">
					<View className="flex-row gap-xs">
						<Text
							className={
								intention.current.amount >= 0 ? "text-success" : "text-danger"
							}
						>
							{formatCurrency(
								locale,
								intention.current.currencyCode,
								absBigInt(intention.current.amount),
							)}
						</Text>
						<Text>{formatPlainDate(intention.current.timestamp)}</Text>
					</View>
					<Icon name="arrow-right" className="size-icon" />
					{intentionDataComponent}
				</View>
			) : (
				intentionDataComponent
			)}
			<View className="flex-row items-center gap-xs">
				{intention.receiptId ? (
					<ButtonLink
						to="/receipts/$id"
						params={{ id: intention.receiptId }}
						variant="outline"
						isIconOnly
						size="sm"
					>
						<Icon name="receipt" className="size-icon-md" />
					</ButtonLink>
				) : null}
				<Text>{intention.note}</Text>
			</View>
			<View className="flex-row justify-between">
				<View className="flex-row gap-2xs">
					<Icon name="sync" className="size-icon" />
					<Text>{formatZonedDateTime(intention.updatedAt)}</Text>
				</View>
				<View className="hidden md:flex">{children}</View>
			</View>
			<View className="self-end md:hidden">{children}</View>
		</Card>
	);
};
