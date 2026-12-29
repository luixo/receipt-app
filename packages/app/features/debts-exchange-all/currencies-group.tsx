import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useLocale } from "~app/hooks/use-locale";
import { getCurrencySymbol } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { useTRPC } from "~app/utils/trpc";
import { Button, ButtonGroup } from "~components/button";
import { SkeletonText } from "~components/skeleton-text";
import type { PeerId } from "~db/ids";
import { CURRENCY_CODES } from "~utils/currency-data";
import { sample, useRng } from "~utils/random";

type Props = {
	selectedCurrencyCode?: CurrencyCode;
	isDisabled: boolean;
	onSelectOther: () => void;
	peerId: PeerId;
	setSelectedCurrencyCode: (currencyCode: CurrencyCode) => void;
};

export const CurrenciesGroup = suspendedFallback<Props>(
	({
		selectedCurrencyCode,
		isDisabled,
		setSelectedCurrencyCode,
		onSelectOther,
		peerId,
	}) => {
		const { t } = useTranslation("debts");
		const trpc = useTRPC();
		const { data: debts } = useSuspenseQuery(
			trpc.debts.getAllPeer.queryOptions({ peerId }),
		);
		const nonResolvedDebts = debts.items.filter(
			(element) => element.sum !== 0n,
		);
		const isSelectedOther =
			selectedCurrencyCode !== undefined &&
			!nonResolvedDebts.some(
				(debt) => debt.currencyCode === selectedCurrencyCode,
			);
		const locale = useLocale();
		return (
			<ButtonGroup
				variant="outline"
				isDisabled={isDisabled}
				className="flex-wrap"
				testID="currencies-group"
			>
				{nonResolvedDebts.map((debt) => (
					<Button
						key={debt.currencyCode}
						variant={
							selectedCurrencyCode === debt.currencyCode ? "primary" : undefined
						}
						onPress={() => setSelectedCurrencyCode(debt.currencyCode)}
						testID="currency-button"
					>
						{getCurrencySymbol(locale, debt.currencyCode)}
					</Button>
				))}
				<Button
					variant={isSelectedOther ? "primary" : undefined}
					onPress={onSelectOther}
					testID="currency-button"
				>
					{isSelectedOther
						? getCurrencySymbol(locale, selectedCurrencyCode)
						: t("exchange.otherButton")}
				</Button>
			</ButtonGroup>
		);
	},
	({ selectedCurrencyCode }) => {
		const { t } = useTranslation("debts");
		const locale = useLocale();
		const rng = useRng();
		const currencyCodes = sample(CURRENCY_CODES, rng(2, 5), rng);
		return (
			<ButtonGroup
				variant="outline"
				isDisabled
				className="flex-wrap"
				testID="currencies-group-skeleton"
			>
				{currencyCodes.map((currencyCode, index) => (
					<Button
						key={currencyCode}
						variant={
							selectedCurrencyCode && index === 0 ? "primary" : undefined
						}
					>
						<SkeletonText
							variant="body-sm"
							sample={getCurrencySymbol(locale, currencyCode)}
						/>
					</Button>
				))}
				<Button>{t("exchange.otherButton")}</Button>
			</ButtonGroup>
		);
	},
);
