import type React from "react";

import { useStore } from "@tanstack/react-form";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { unique } from "remeda";
import { z } from "zod";

import { suspendedFallback } from "~app/components/suspense-wrapper";
import type { useAddDebts } from "~app/hooks/use-add-debts";
import { useLocale } from "~app/hooks/use-locale";
import { formatCurrency, getCurrencySymbol } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { useAppForm } from "~app/utils/forms";
import type { Locale } from "~app/utils/locale";
import {
	MAX_MINOR,
	ZERO_MINOR,
	absMinor,
	exchangeMinor,
} from "~app/utils/money";
import { useTRPC } from "~app/utils/trpc";
import {
	currencyCodeSchema,
	currencyRateSchema,
	currencyRateSchemaDecimal,
} from "~app/utils/validation";
import { Button } from "~components/button";
import { Skeleton } from "~components/skeleton";
import { SkeletonNumberInput } from "~components/skeleton-number-input";
import { Text } from "~components/text";
import { View } from "~components/view";
import type { PeerId } from "~db/ids";

type SourceDebt = { currencyCode: CurrencyCode; sum: bigint };

const ratesSchema = z.record(
	currencyCodeSchema,
	z.record(currencyCodeSchema, currencyRateSchema),
);
type Form = z.infer<typeof ratesSchema>;

const convertDebts = (
	sourceDebts: SourceDebt[],
	target: CurrencyCode,
	rates: Form[CurrencyCode] | undefined,
) =>
	sourceDebts.map(({ sum, currencyCode }) =>
		exchangeMinor(sum, currencyCode, target, rates?.[currencyCode] ?? 0),
	);

const sumAmounts = (amounts: bigint[]) =>
	amounts.reduce((sum, amount) => sum + amount, ZERO_MINOR);

const createFormSchema = (sourceDebts: SourceDebt[], target: CurrencyCode) =>
	ratesSchema.refine((rates) => {
		const amounts = convertDebts(sourceDebts, target, rates[target]);
		// Individual conversions must be non-zero, even when they offset each other.
		return (
			sourceDebts.every(({ sum }) => absMinor(sum) <= MAX_MINOR) &&
			amounts.every(Boolean) &&
			absMinor(sumAmounts(amounts)) <= MAX_MINOR
		);
	});

const getDebt = (
	t: TFunction<"debts">,
	currencyCode: CurrencyCode,
	selectedCurrencyCode: CurrencyCode,
	sourceDebts: SourceDebt[],
	selectedRates: Record<CurrencyCode, number> | undefined,
	locale: Locale,
) => {
	if (currencyCode === selectedCurrencyCode) {
		return {
			amount: sumAmounts(
				convertDebts(sourceDebts, selectedCurrencyCode, selectedRates),
			),
			currencyCode,
			note: t("exchange.defaultNoteFrom", {
				debts: sourceDebts
					.map(({ currencyCode: sourceCurrencyCode, sum }) =>
						formatCurrency(locale, sourceCurrencyCode, sum),
					)
					.join(", "),
			}),
		};
	}
	const matchedDebt = sourceDebts.find(
		(debt) => debt.currencyCode === currencyCode,
	);
	if (!matchedDebt) {
		throw new Error(
			`Expected to match every currency debt, ${currencyCode} is missing`,
		);
	}
	const selectedRate = selectedRates?.[currencyCode] ?? 0;
	const amount = -exchangeMinor(
		matchedDebt.sum,
		currencyCode,
		selectedCurrencyCode,
		selectedRate,
	);
	return {
		amount: -matchedDebt.sum,
		currencyCode,
		note: t("exchange.defaultNoteTo", {
			debt: amount
				? formatCurrency(locale, selectedCurrencyCode, amount)
				: getCurrencySymbol(locale, selectedCurrencyCode),
		}),
	};
};

type Props = {
	selectedCurrencyCode: CurrencyCode;
	peerId: PeerId;
	submit?: ReturnType<typeof useAddDebts>["submit"];
	isDisabled: boolean;
};

export const PlannedDebts: React.FC<Props> = suspendedFallback(
	({ selectedCurrencyCode, peerId, submit, isDisabled }) => {
		const { t } = useTranslation("debts");
		const trpc = useTRPC();
		const { data: debts } = useSuspenseQuery(
			trpc.debts.getAllPeer.queryOptions({ peerId }),
		);
		const sourceDebts = debts.items.filter(
			({ sum, currencyCode }) =>
				Boolean(sum) && currencyCode !== selectedCurrencyCode,
		);
		const to = unique(sourceDebts.map((debt) => debt.currencyCode));
		const allCurrencyCodes = [...to, selectedCurrencyCode];
		const locale = useLocale();
		const rateQueries =
			to.length === 0 || isDisabled
				? []
				: [
						trpc.currency.rates.queryOptions({
							from: selectedCurrencyCode,
							to,
						}),
					];
		const [rates] = useSuspenseQueries({ queries: rateQueries });
		const formSchema = createFormSchema(sourceDebts, selectedCurrencyCode);
		const form = useAppForm({
			defaultValues: {
				[selectedCurrencyCode]: rates?.data ?? {},
			} satisfies Form,
			validators: {
				onMount: formSchema,
				onChange: formSchema,
				onSubmit: formSchema,
			},
			onSubmit: ({ value }) => {
				const timestamp = Temporal.Now.plainDateISO();
				return submit?.(
					allCurrencyCodes.flatMap((currencyCode) => {
						const debt = getDebt(
							t,
							currencyCode,
							selectedCurrencyCode,
							sourceDebts,
							value[selectedCurrencyCode] ?? {},
							locale,
						);
						if (!debt.amount) {
							return [];
						}
						return {
							note: debt.note,
							currencyCode,
							peerId,
							amount: debt.amount,
							timestamp,
						};
					}),
				);
			},
		});
		const selectedRates = useStore(
			form.store,
			(store) => store.values[selectedCurrencyCode],
		);
		return (
			<form.AppForm>
				<form.Form className="flex flex-col gap-4" testID="planned-debts-form">
					{allCurrencyCodes.map((currencyCode) => {
						const selected = selectedCurrencyCode === currencyCode;
						const debt = getDebt(
							t,
							currencyCode,
							selectedCurrencyCode,
							sourceDebts,
							selectedRates,
							locale,
						);
						return (
							<View className="gap-1" key={currencyCode}>
								<View className="flex-row gap-4">
									<Text
										className={`flex-1 self-center ${
											debt.amount >= 0 ? "text-success" : "text-danger"
										}`}
									>
										{formatCurrency(locale, currencyCode, debt.amount)}
									</Text>
									<View className="flex-1" testID="planned-debt-row">
										{selected ? null : (
											<form.AppField
												// Reload input on selected currency code change, otherwise
												// the hook will run `register` method which will propagate current value
												key={selectedCurrencyCode}
												name={`${selectedCurrencyCode}.${currencyCode}`}
											>
												{(field) => (
													<field.NumberField
														value={field.state.value}
														isDisabled={isDisabled}
														onValueChange={field.setValue}
														name={field.name}
														onBlur={field.handleBlur}
														fieldError={
															field.state.meta.isDirty
																? field.state.meta.errors
																: undefined
														}
														minValue={0}
														fractionDigits={currencyRateSchemaDecimal}
														aria-label={currencyCode}
														isRequired
													/>
												)}
											</form.AppField>
										)}
									</View>
									<View className="hidden flex-1 justify-center md:flex">
										<Text>{debt.note}</Text>
									</View>
								</View>
								<View className="md:hidden">
									<Text>{debt.note}</Text>
								</View>
							</View>
						);
					})}
					{submit ? (
						<form.Subscribe
							selector={(state) =>
								state.canSubmit && allCurrencyCodes.length > 1
							}
						>
							{(canSubmit) => (
								<Button
									testID="send-debts"
									isDisabled={!canSubmit || isDisabled}
									type="submit"
								>
									{t("exchange.sendButton")}
								</Button>
							)}
						</form.Subscribe>
					) : null}
				</form.Form>
			</form.AppForm>
		);
	},
	() => {
		const { t } = useTranslation("debts");
		return (
			<View
				className="flex flex-col gap-4"
				testID="planned-debts-form-skeleton"
			>
				{Array.from({ length: 3 }).map((_, index) => (
					// oxlint-disable-next-line react/no-array-index-key
					<View className="gap-1" key={index}>
						<View className="flex-row gap-4">
							<View className="flex-1 self-center">
								<Skeleton className="h-6 w-20 rounded-md" />
							</View>
							<View className="flex-1">
								<SkeletonNumberInput />
							</View>
							<View className="hidden flex-1 justify-center md:flex">
								<Skeleton className="h-6 w-48 rounded-md" />
							</View>
						</View>
						<View className="md:hidden">
							<Skeleton className="h-6 w-48 rounded-md" />
						</View>
					</View>
				))}
				<Button isDisabled>{t("exchange.sendButton")}</Button>
			</View>
		);
	},
);
