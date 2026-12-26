import React from "react";

import { useTranslation } from "react-i18next";

import { useLocale } from "~app/hooks/use-locale";
import { useShowResolvedDebts } from "~app/hooks/use-show-resolved-debts";
import { formatCurrency } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { Skeleton } from "~components/skeleton";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";
import { absBigInt } from "~utils/bigint";

const DebtGroupElementSkeleton = () => (
	<Skeleton className="h-6 w-20 rounded-sm" testID="debt-group-element" />
);

type DebtElement = { currencyCode: CurrencyCode; sum: bigint };

const DebtGroupElement: React.FC<DebtElement> = ({ currencyCode, sum }) => {
	const locale = useLocale();
	return (
		<Text
			key={currencyCode}
			testID="debts-group-element"
			className={cn("line-clamp-1", sum >= 0 ? "text-success" : "text-danger")}
		>
			{formatCurrency(locale, currencyCode, absBigInt(sum))}
		</Text>
	);
};

const SeparatedDebts: React.FC<{ children: React.ReactNode[] }> = ({
	children,
}) => (
	<>
		{children.map((child, index) =>
			// oxlint-disable-next-line typescript/strict-boolean-expressions
			child ? (
				<React.Fragment
					key={typeof child === "object" && "key" in child ? child.key : null}
				>
					{/* oxlint-disable-next-line react/jsx-no-literals */}
					{index === 0 ? null : <Text>•</Text>}
					{child}
				</React.Fragment>
			) : null,
		)}
	</>
);

export const DebtsGroupSkeleton: React.FC<{
	amount: number;
	className?: string;
}> = ({ amount, className }) => {
	const elements = React.useMemo(
		() => Array.from({ length: amount }, (_, index) => index),
		[amount],
	);
	return (
		<View
			className={cn(
				"shrink flex-row flex-wrap items-center justify-center gap-xs",
				className,
			)}
		>
			<SeparatedDebts>
				{elements.map((index) => (
					<DebtGroupElementSkeleton key={index} />
				))}
			</SeparatedDebts>
		</View>
	);
};

type Props = {
	debts: DebtElement[];
} & React.ComponentProps<typeof View>;

export const DebtsGroup: React.FC<Props> = ({ debts, className, ...props }) => {
	const { t } = useTranslation("default");
	const [showResolvedDebts] = useShowResolvedDebts();
	const filteredDebts = showResolvedDebts
		? debts
		: debts.filter((element) => element.sum !== 0n);
	return (
		<View
			className={cn(
				"shrink flex-row flex-wrap items-center justify-center gap-xs",
				className,
			)}
			testID="debts-group"
			{...props}
		>
			<SeparatedDebts>
				{filteredDebts.map(({ currencyCode, sum }) => (
					<DebtGroupElement
						key={currencyCode}
						currencyCode={currencyCode}
						sum={sum}
					/>
				))}
			</SeparatedDebts>
			{filteredDebts.length === 0 ? (
				<Text>
					{!showResolvedDebts && debts.length !== 0
						? t("components.debtsGroup.allResolved")
						: t("components.debtsGroup.noDebtsYet")}
				</Text>
			) : null}
		</View>
	);
};
