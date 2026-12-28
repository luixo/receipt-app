import React from "react";

import { useTranslation } from "react-i18next";

import { useLocale } from "~app/hooks/use-locale";
import { useShowResolvedDebts } from "~app/hooks/use-show-resolved-debts";
import { formatCurrency } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";
import { CURRENCY_CODES } from "~utils/currency-data";
import { round } from "~utils/math";
import { sample, useRandom } from "~utils/random";

type DebtElement = { currencyCode: CurrencyCode; sum: number };

const DebtGroupElement: React.FC<DebtElement> = ({ currencyCode, sum }) => {
	const locale = useLocale();
	return (
		<Text
			key={currencyCode}
			testID="debts-group-element"
			className={cn("line-clamp-1", sum >= 0 ? "text-success" : "text-danger")}
		>
			{formatCurrency(locale, currencyCode, round(Math.abs(sum)))}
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

export const useSkeletonCurrencyCodes = () => {
	const random = useRandom();
	return sample(CURRENCY_CODES, random(2, 5), random);
};

const groupClassName =
	"shrink flex-row flex-wrap items-center justify-center gap-xs";

export const DebtsGroupSkeleton: React.FC<{
	className?: string;
}> = ({ className }) => {
	const locale = useLocale();
	const currencyCodes = useSkeletonCurrencyCodes();
	const random = useRandom();
	return (
		<View className={cn(groupClassName, className)}>
			<SeparatedDebts>
				{currencyCodes.map((currencyCode) => (
					<SkeletonText
						key={currencyCode}
						sample={formatCurrency(locale, currencyCode, random(10, 500))}
						testID="debt-group-element"
					/>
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
		: debts.filter((element) => element.sum !== 0);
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
					{!showResolvedDebts && debts.length !== 0
						? t("components.debtsGroup.allResolved")
						: t("components.debtsGroup.noDebtsYet")}
				</Text>
			) : null}
		</View>
	);
};
