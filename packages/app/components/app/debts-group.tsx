import React from "react";

import { useTranslation } from "react-i18next";

import { useLocale } from "~app/hooks/use-locale";
import { useShowResolvedDebts } from "~app/hooks/use-show-resolved-debts";
import { formatCurrency } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { skeletonSamples } from "~app/utils/skeleton-samples";
import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";
import { absBigInt } from "~utils/bigint";
import { CURRENCY_CODES } from "~utils/currency-data";
import { sample, useRng } from "~utils/random";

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

const groupClassName =
	"shrink flex-row flex-wrap items-center justify-center gap-xs";

export const DebtsGroupSkeleton: React.FC<{
	className?: string;
}> = ({ className }) => {
	const locale = useLocale();
	const rng = useRng();
	const currencyCodes = sample(CURRENCY_CODES, rng(2, 5), rng);
	return (
		<View className={cn(groupClassName, className)}>
			<SeparatedDebts>
				{currencyCodes.map((currencyCode) => (
					<SkeletonText
						key={currencyCode}
						sample={formatCurrency(
							locale,
							currencyCode,
							skeletonSamples.amount(rng, currencyCode),
						)}
						testID="debt-group-element"
					/>
				))}
			</SeparatedDebts>
		</View>
	);
};

type Props = {
	debts: DebtElement[];
	scope: "all" | "peer";
} & React.ComponentProps<typeof View>;

export const DebtsGroup: React.FC<Props> = ({
	debts,
	scope,
	className,
	...props
}) => {
	const { t } = useTranslation("default");
	const [showResolvedDebts] = useShowResolvedDebts();
	const filteredDebts = showResolvedDebts
		? debts
		: debts.filter((element) => element.sum !== 0n);
	return (
		<View
			className={cn(groupClassName, className)}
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
					{debts.length === 0
						? t("components.debtsGroup.noDebtsYet")
						: scope === "all"
							? t("components.debtsGroup.netZero")
							: t("components.debtsGroup.allResolved")}
				</Text>
			) : null}
		</View>
	);
};
