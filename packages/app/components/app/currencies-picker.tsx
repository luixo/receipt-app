import React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useLocale } from "~app/hooks/use-locale";
import type { TRPCQueryInput } from "~app/trpc";
import { getCurrencyDescription } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { Divider } from "~components/divider";
import { Modal } from "~components/modal";
import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import { View } from "~components/view";
import { CURRENCY_CODES } from "~utils/currency-data";
import { sample, useRandom } from "~utils/random";

const SkeletonCurrencyButton: React.FC<{
	sampleText: string;
	isSelected?: boolean;
}> = ({ sampleText, isSelected }) => (
	<Button variant={isSelected ? "primary" : "outline"} isDisabled>
		<SkeletonText variant="body-sm" sample={sampleText} />
	</Button>
);

type LoaderProps = {
	selectedCurrencyCode?: CurrencyCode;
	onChange: (nextCurrencyCode: CurrencyCode) => void;
	topQueryOptions: TRPCQueryInput<"currency.top">["options"];
	hiddenCurrencies?: CurrencyCode[];
	onLoad?: (
		currencyCodes: CurrencyCode[],
		topCurrencyCodes: CurrencyCode[],
	) => void;
};

const CurrenciesPickerLoader = suspendedFallback<LoaderProps>(
	({
		selectedCurrencyCode,
		onChange,
		topQueryOptions,
		hiddenCurrencies = [],
		onLoad,
	}) => {
		const locale = useLocale();
		const trpc = useTRPC();
		const { data: currencies } = useSuspenseQuery(
			trpc.currency.getList.queryOptions(),
		);
		const { data: topCurrencies } = useSuspenseQuery(
			trpc.currency.top.queryOptions({
				options: topQueryOptions,
			}),
		);
		const topCurrencyCodes = React.useMemo(
			() =>
				topCurrencies.items
					.map(({ currencyCode }) => currencyCode)
					.filter((code) => !hiddenCurrencies.includes(code)),
			[hiddenCurrencies, topCurrencies],
		);
		const codes = React.useMemo(
			() => currencies.items.filter((code) => !hiddenCurrencies.includes(code)),
			[hiddenCurrencies, currencies],
		);
		onLoad?.(codes, topCurrencyCodes);
		const sortedCodes = codes.toSorted((a, b) => {
			const aIndex = topCurrencyCodes.indexOf(a);
			const bIndex = topCurrencyCodes.indexOf(b);
			if (aIndex === -1 && bIndex === -1) {
				return 0;
			}
			if (aIndex === -1) {
				return 1;
			}
			if (bIndex === -1) {
				return -1;
			}
			return aIndex - bIndex;
		});
		const formattedCurrencies = sortedCodes.map((currencyCode) => ({
			code: currencyCode,
			description: getCurrencyDescription(locale, currencyCode),
		}));
		return (
			<View className="flex-row flex-wrap gap-xs">
				{formattedCurrencies.map(({ code, description }, index) => (
					<React.Fragment key={code}>
						{index === topCurrencies.items.length && index !== 0 ? (
							<Divider className="my-xs" />
						) : null}
						<Button
							onPress={() => onChange(code)}
							variant={code === selectedCurrencyCode ? "primary" : "outline"}
							data-currency-code={code}
							testID="currency-button"
						>
							{description}
						</Button>
					</React.Fragment>
				))}
			</View>
		);
	},
	() => {
		const locale = useLocale();
		const random = useRandom();
		const topCount = 3;
		const currencyCodes = sample(CURRENCY_CODES, topCount + 10, random);
		return (
			<View className="flex-row flex-wrap gap-xs">
				{currencyCodes.slice(0, topCount).map((currencyCode, index) => (
					<SkeletonCurrencyButton
						key={currencyCode}
						isSelected={index === 0}
						sampleText={getCurrencyDescription(locale, currencyCode)}
					/>
				))}
				<Divider className="my-xs" />
				{currencyCodes.slice(topCount).map((currencyCode) => (
					<SkeletonCurrencyButton
						key={currencyCode}
						sampleText={getCurrencyDescription(locale, currencyCode)}
					/>
				))}
			</View>
		);
	},
);

type WrapperProps = LoaderProps & {
	modalOpen: boolean;
	switchModalOpen: (open: boolean) => void;
};

export const CurrenciesPicker: React.FC<WrapperProps> = ({
	modalOpen,
	switchModalOpen,
	topQueryOptions,
	...props
}) => {
	const { t } = useTranslation("default");
	return (
		<Modal
			label={t("components.currenciesPicker.label")}
			isOpen={modalOpen}
			onOpenChange={switchModalOpen}
			className="max-w-xl"
			bodyClassName="flex flex-col"
			testID="currencies-picker"
			header={
				<Text variant="h3">{t("components.currenciesPicker.title")}</Text>
			}
		>
			<CurrenciesPickerLoader topQueryOptions={topQueryOptions} {...props} />
		</Modal>
	);
};
