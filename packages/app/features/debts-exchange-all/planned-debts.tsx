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
import { truncateGeneratedDebtNote } from "~app/utils/debts";
import { useAppForm } from "~app/utils/forms";
import type { Locale } from "~app/utils/locale";
import { useTRPC } from "~app/utils/trpc";
import {
	currencyCodeSchema,
	currencyRateSchema,
	currencyRateSchemaDecimal,
	debtAmountSchema,
	debtAmountSchemaDecimal,
} from "~app/utils/validation";
import { Button } from "~components/button";
import { SkeletonNumberInput } from "~components/skeleton-number-input";
import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import { View } from "~components/view";
import type { PeerId } from "~db/ids";
import { CURRENCY_CODES } from "~utils/currency-data";
import { round } from "~utils/math";
import { sample, useRandom } from "~utils/random";

type SourceDebt = { currencyCode: CurrencyCode; sum: number };

const rateScale = 10 ** currencyRateSchemaDecimal;
const subunits = 10 ** debtAmountSchemaDecimal;

const exchange = (sum: number, rate: number) => {
	const scaledRate = Math.round(rate * rateScale);
	if (!Number.isFinite(scaledRate) || scaledRate <= 0) {
		return 0;
	}
	// Divide in subunits so exact half cents round away from zero on both sides.
	const amount = BigInt(Math.round(Math.abs(sum) * subunits));
	const divisor = BigInt(scaledRate);
	const converted = (amount * BigInt(rateScale) + divisor / 2n) / divisor;
	return (Math.sign(sum) * Number(converted)) / subunits;
};

const ratesSchema = z.record(
	currencyCodeSchema,
	z.record(currencyCodeSchema, currencyRateSchema),
);
type Form = z.infer<typeof ratesSchema>;

const convertDebts = (
	sourceDebts: SourceDebt[],
	rates: Form[CurrencyCode] | undefined,
) =>
	sourceDebts.map(({ sum, currencyCode }) =>
		exchange(sum, rates?.[currencyCode] ?? 0),
	);

const getTargetAmount = (converted: number[]) =>
	round(converted.reduce((sum, amount) => sum + amount, 0));

const createFormSchema = (sourceDebts: SourceDebt[], target: CurrencyCode) =>
	ratesSchema.refine((rates) => {
		const converted = convertDebts(sourceDebts, rates[target]);
		const total = getTargetAmount(converted);
		return (
			converted.every((amount) => amount !== 0) &&
			sourceDebts.every(
				({ sum }) => debtAmountSchema.safeParse(-sum).success,
			) &&
			(total === 0 || debtAmountSchema.safeParse(total).success)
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
			amount: getTargetAmount(convertDebts(sourceDebts, selectedRates)),
			currencyCode,
			note: truncateGeneratedDebtNote(
				t("exchange.defaultNoteFrom", {
					debts: sourceDebts
						.map(({ currencyCode: sourceCurrencyCode, sum }) =>
							formatCurrency(locale, sourceCurrencyCode, sum),
						)
						.join(", "),
				}),
			),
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
	const amount = -exchange(matchedDebt.sum, selectedRate);
	return {
		amount: -matchedDebt.sum,
		currencyCode,
		note: truncateGeneratedDebtNote(
			t("exchange.defaultNoteTo", {
				debt:
					amount === 0
						? getCurrencySymbol(locale, selectedCurrencyCode)
						: formatCurrency(locale, selectedCurrencyCode, amount),
			}),
		),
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
				sum !== 0 && currencyCode !== selectedCurrencyCode,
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
						if (debt.amount === 0) {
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
				<form.Form className="flex flex-col gap-md" testID="planned-debts-form">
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
							<View className="gap-2xs" key={currencyCode}>
								<View className="flex-row gap-md">
									<Text
										className={`flex-1 self-center ${
											debt.amount >= 0 ? "text-success" : "text-danger"
										}`}
									>
										{formatCurrency(locale, currencyCode, round(debt.amount))}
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
		const random = useRandom();
		const locale = useLocale();
		// oxlint-disable-next-line typescript/no-non-null-assertion
		const target = CURRENCY_CODES.at(random(0, CURRENCY_CODES.length - 1))!;
		const sources = sample(
			CURRENCY_CODES.filter((code) => code !== target),
			3,
			random,
		);
		return (
			<View
				className="flex flex-col gap-md"
				testID="planned-debts-form-skeleton"
			>
				{sources.map((source) => {
					const sum = random(10, 500);
					const rate = random(1, rateScale * 2) / rateScale;
					const amount = formatCurrency(locale, source, sum);
					const conversion = `${amount} → ${formatCurrency(locale, target, exchange(sum, rate))}`;
					return (
						<View className="gap-2xs" key={source}>
							<View className="flex-row gap-md">
								<View className="flex-1 self-center">
									<SkeletonText sample={amount} />
								</View>
								<View className="flex-1">
									<SkeletonNumberInput sample={String(rate)} />
								</View>
								<View className="hidden flex-1 justify-center md:flex">
									<SkeletonText sample={conversion} />
								</View>
							</View>
							<View className="md:hidden">
								<SkeletonText sample={conversion} />
							</View>
						</View>
					);
				})}
				<Button isDisabled>{t("exchange.sendButton")}</Button>
			</View>
		);
	},
);
