import React from "react";

import { skipToken, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { entries, fromKeys, pick, uniqueBy } from "remeda";
import { z } from "zod";

import { CurrenciesPicker } from "~app/components/app/currencies-picker";
import { PeersSuggest } from "~app/components/app/peers-suggest";
import { PageHeader } from "~app/components/page-header";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { ShowResolvedDebtsOption } from "~app/features/settings/show-resolved-debts-option";
import { getPathHooks } from "~app/hooks/navigation";
import { useAddDebts } from "~app/hooks/use-add-debts";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useLocale } from "~app/hooks/use-locale";
import { useShowResolvedDebts } from "~app/hooks/use-show-resolved-debts";
import { MONEY_DECIMALS, getCurrencySymbol } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { truncateGeneratedDebtNote } from "~app/utils/debts";
import { useAppForm } from "~app/utils/forms";
import { useTRPC } from "~app/utils/trpc";
import {
	currencyCodeSchema,
	debtAmountInputSchema,
} from "~app/utils/validation";
import { BackLink } from "~components/back-link";
import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { Overlay } from "~components/overlay";
import { SkeletonNumberInput } from "~components/skeleton-number-input";
import { SkeletonText } from "~components/skeleton-text";
import { Spinner } from "~components/spinner";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";
import type { PeerId } from "~db/ids";
import { bigIntToNumber, numberToBigInt } from "~utils/bigint";
import { CURRENCY_CODES } from "~utils/currency-data";
import { sample, useRng } from "~utils/random";

const formSchema = z
	.record(currencyCodeSchema, debtAmountInputSchema.or(z.literal(0)))
	.refine(
		(record) =>
			entries(record).some(
				([, sum]) => !Number.isNaN(sum) && Number.isFinite(sum) && sum !== 0,
			),
		{ message: "No non-zero transfers" },
	);
type Form = z.infer<typeof formSchema>;

/* oxlint-disable typescript/no-unnecessary-template-expression */
// Typescript is not as good with flavored types inside template literals
const transformCurrencyCode = (currencyCode: CurrencyCode): `${CurrencyCode}` =>
	currencyCode as `${CurrencyCode}`;
/* oxlint-enable typescript/no-unnecessary-template-expression */

const DebtsListForm = suspendedFallback<{
	fromPeerId: PeerId;
	toPeerId?: PeerId;
	submit?: ReturnType<typeof useAddDebts>["submit"];
	isDisabled: boolean;
}>(
	({ fromPeerId, toPeerId, submit, isDisabled }) => {
		const { t } = useTranslation("debts");
		const trpc = useTRPC();
		const [extraCurrencyCodes, setExtraCurrencyCodes] = React.useState<
			CurrencyCode[]
		>([]);

		const { data: fromPeerData } = useSuspenseQuery(
			trpc.debts.getAllPeer.queryOptions({ peerId: fromPeerId }),
		);
		const { data: fromPeer } = useSuspenseQuery(
			trpc.peers.get.queryOptions({ id: fromPeerId }),
		);
		const { data: toPeer } = useQuery(
			trpc.peers.get.queryOptions(toPeerId ? { id: toPeerId } : skipToken),
		);
		const [showResolvedDebts] = useShowResolvedDebts();
		const nonResolvedDebts = React.useMemo(
			() => fromPeerData.items.filter((element) => element.sum !== 0n),
			[fromPeerData.items],
		);
		const hasResolvedDebts =
			fromPeerData.items.length !== nonResolvedDebts.length;
		const aggregatedDebts = showResolvedDebts
			? fromPeerData.items
			: nonResolvedDebts;

		const allCurrenciesWithSums = React.useMemo(
			() =>
				uniqueBy(
					[
						...aggregatedDebts.map(({ currencyCode, sum }) => ({
							currencyCode,
							sum: bigIntToNumber(sum, MONEY_DECIMALS),
						})),
						...extraCurrencyCodes.map((currencyCode) => ({
							currencyCode,
							sum: null,
						})),
					],
					({ currencyCode }) => currencyCode,
				),
			[aggregatedDebts, extraCurrencyCodes],
		);
		const visibleCurrencyCodes = React.useMemo(
			() => allCurrenciesWithSums.map(({ currencyCode }) => currencyCode),
			[allCurrenciesWithSums],
		);
		const visibleFormSchema = z.preprocess(
			(values: Form) => pick(values, visibleCurrencyCodes),
			formSchema,
		);
		const locale = useLocale();
		const form = useAppForm({
			defaultValues: fromKeys(visibleCurrencyCodes, () => 0) satisfies Form,
			validators: {
				onMount: visibleFormSchema,
				onChange: visibleFormSchema,
				onSubmit: visibleFormSchema,
			},
			onSubmit: ({ value, formApi }) => {
				const timestamp = Temporal.Now.plainDateISO();
				if (!toPeer) {
					throw new Error(`Expected to have target peer`);
				}
				return submit?.(
					visibleCurrencyCodes.flatMap((currencyCode) => {
						const input = value[currencyCode] ?? 0;
						if (input === 0) {
							return [];
						}
						const amount = numberToBigInt(input, MONEY_DECIMALS);
						const fromMutationVars = {
							note: truncateGeneratedDebtNote(
								t("transfer.defaultNoteTo", {
									peer: toPeer.publicName || toPeer.name,
								}),
							),
							currencyCode,
							peerId: fromPeerId,
							amount: -amount,
							timestamp,
						};
						const toMutationVars = {
							note: truncateGeneratedDebtNote(
								t("transfer.defaultNoteFrom", {
									peer: fromPeer.publicName || fromPeer.name,
								}),
							),
							currencyCode,
							peerId: toPeer.id,
							amount,
							timestamp,
						};
						return [fromMutationVars, toMutationVars];
					}),
					() => {
						formApi.reset();
						void formApi.validate("change");
					},
				);
			},
		});
		React.useEffect(() => {
			void form.validate("change");
		}, [form, visibleCurrencyCodes]);
		const setAllMax = React.useCallback(() => {
			for (const { currencyCode, sum } of allCurrenciesWithSums) {
				if (sum !== null) {
					form.setFieldValue(transformCurrencyCode(currencyCode), sum);
				}
			}
		}, [allCurrenciesWithSums, form]);
		const [
			currencyModalOpen,
			{
				setTrue: openCurrencyModal,
				switchValue: switchCurrencyModal,
				setFalse: closeCurrencyModal,
			},
		] = useBooleanState();
		const onCurrencyChange = React.useCallback(
			(currencyCode: CurrencyCode) => {
				setExtraCurrencyCodes((codes) => [...codes, currencyCode]);
				form.setFieldValue(transformCurrencyCode(currencyCode), 0);
				closeCurrencyModal();
			},
			[closeCurrencyModal, form],
		);
		const removeExtraCurrencyCode = React.useCallback(
			(currencyCode: CurrencyCode) => {
				form.deleteField(transformCurrencyCode(currencyCode));
				setExtraCurrencyCodes((codes) =>
					codes.filter((code) => code !== currencyCode),
				);
			},
			[form],
		);

		return (
			<>
				<form.AppForm>
					<form.Form
						className="flex flex-col gap-md"
						testID="debts-transfer-form"
					>
						<View className="flex gap-xs">
							{!hasResolvedDebts && allCurrenciesWithSums.length === 0 ? (
								<Text>{t("transfer.form.noDebts")}</Text>
							) : (
								<>
									<View className="flex-row gap-md self-end">
										{hasResolvedDebts ? (
											<ShowResolvedDebtsOption isDisabled={isDisabled} />
										) : null}
										{allCurrenciesWithSums.length === 0 ? (
											<Text className="self-center">
												{t("transfer.form.allSettled")}
											</Text>
										) : (
											<Button
												variant="secondary"
												onPress={setAllMax}
												isDisabled={isDisabled}
											>
												{t("transfer.form.allMax")}
											</Button>
										)}
									</View>
									{allCurrenciesWithSums.map(({ currencyCode, sum }) => (
										<form.AppField
											key={currencyCode}
											name={transformCurrencyCode(currencyCode)}
										>
											{(field) => {
												const currencySymbol = getCurrencySymbol(
													locale,
													currencyCode,
												);
												return (
													<View
														testID={`debts-transfer-amount-${currencyCode}`}
														className="flex items-center gap-xs sm:flex-row"
													>
														<Text className="flex-2">{currencySymbol}</Text>
														<field.NumberField
															value={field.state.value}
															isDisabled={isDisabled}
															fractionDigits={MONEY_DECIMALS}
															formatOptions={{ signDisplay: "exceptZero" }}
															onValueChange={field.setValue}
															name={field.name}
															onBlur={field.handleBlur}
															fieldError={
																field.state.meta.isDirty
																	? field.state.meta.errors
																	: undefined
															}
															className={cn(
																"flex-6 rounded-xl border-(length:--stroke-strong)",
																field.state.value
																	? field.state.value > 0
																		? "border-credit"
																		: "border-debit"
																	: "border-transparent",
															)}
															aria-label={currencySymbol}
															startContent={
																<View
																	testID="debts-transfer-sign"
																	onPress={
																		!isDisabled && field.state.value
																			? () =>
																					field.setValue(
																						(prevValue) => -prevValue,
																					)
																			: undefined
																	}
																	className={cn(
																		"size-icon-sm rounded-sm",
																		field.state.value
																			? field.state.value > 0
																				? "bg-credit"
																				: "bg-debit"
																			: "bg-default",
																	)}
																/>
															}
															endContent={
																sum === null ? (
																	<Button
																		onPress={() =>
																			removeExtraCurrencyCode(currencyCode)
																		}
																		variant="danger"
																		isDisabled={isDisabled}
																		isIconOnly
																	>
																		<Icon className="size-icon" name="trash" />
																	</Button>
																) : (
																	<View
																		onPress={
																			isDisabled
																				? undefined
																				: () => field.setValue(sum)
																		}
																	>
																		<Text>{t("transfer.form.max")}</Text>
																	</View>
																)
															}
														/>
													</View>
												);
											}}
										</form.AppField>
									))}
								</>
							)}
							<Button
								className="self-start"
								variant="secondary"
								onPress={openCurrencyModal}
								isDisabled={isDisabled}
							>
								{t("transfer.form.addCurrencyButton")}
							</Button>
						</View>
						{submit ? (
							<form.Subscribe
								selector={(state) => state.canSubmit && state.isValid}
							>
								{(canSubmit) => (
									<Button
										isDisabled={
											!canSubmit ||
											isDisabled ||
											!toPeer ||
											fromPeerId === toPeerId
										}
										type="submit"
									>
										{t("transfer.form.submit")}
									</Button>
								)}
							</form.Subscribe>
						) : null}
					</form.Form>
				</form.AppForm>
				<CurrenciesPicker
					onChange={onCurrencyChange}
					modalOpen={currencyModalOpen}
					switchModalOpen={switchCurrencyModal}
					topQueryOptions={{ type: "debts" }}
					hiddenCurrencies={visibleCurrencyCodes}
				/>
			</>
		);
	},
	() => {
		const { t } = useTranslation("debts");
		const rng = useRng();
		const currencyCodes = sample(CURRENCY_CODES, rng(2, 5), rng);
		const locale = useLocale();
		return (
			<View className="flex flex-col gap-md">
				<View className="flex gap-xs">
					<Button variant="secondary" className="self-end" isDisabled>
						{t("transfer.form.allMax")}
					</Button>
					{currencyCodes.map((currencyCode) => (
						<View
							className="flex items-center gap-xs sm:flex-row"
							key={currencyCode}
							testID="debts-transfer-amount-skeleton"
						>
							<SkeletonText
								className="sm:flex-2"
								sample={getCurrencySymbol(locale, currencyCode)}
							/>
							<SkeletonNumberInput
								className="rounded-xl border-(length:--stroke-strong) border-transparent sm:flex-6"
								startContent={
									<View className="size-icon-sm rounded-sm bg-default" />
								}
								defaultValue={0}
								endContent={<Text>{t("transfer.form.max")}</Text>}
							/>
						</View>
					))}
				</View>
				<Button className="self-start" variant="secondary" isDisabled>
					{t("transfer.form.addCurrencyButton")}
				</Button>
				<Button isDisabled>{t("transfer.form.submit")}</Button>
			</View>
		);
	},
);

const { useQueryState } = getPathHooks("/_protected/debts/transfer");

export const DebtsTransferScreen = () => {
	const [fromId, setFromId] = useQueryState("from");
	const [toId, setToId] = useQueryState("to");
	const { submit, retry, status } = useAddDebts(
		fromId && toId ? `${fromId}:${toId}` : undefined,
	);
	const isDisabled = status === "pending" || status === "partial";
	const { t } = useTranslation("debts");
	const onFromClick = React.useCallback(
		(peerId: PeerId) => setFromId(fromId === peerId ? undefined : peerId),
		[fromId, setFromId],
	);
	const onToClick = React.useCallback(
		(peerId: PeerId) => setToId(toId === peerId ? undefined : peerId),
		[setToId, toId],
	);

	return (
		<>
			<PageHeader
				startContent={
					fromId ? (
						<BackLink to="/debts/peer/$id" params={{ id: fromId }} />
					) : (
						<BackLink to="/debts" />
					)
				}
			>
				{t("transfer.title")}
			</PageHeader>
			<Overlay
				className="gap-md"
				testID={isDisabled ? "suspended-overlay" : undefined}
				overlay={
					status === "pending" ? (
						<Spinner size="lg" />
					) : status === "partial" ? (
						<View />
					) : null
				}
			>
				<View className="flex-row gap-xs self-center">
					<PeersSuggest
						label={t("transfer.form.from.label")}
						selected={fromId}
						isDisabled={isDisabled}
						onPeerClick={onFromClick}
						closeOnSelect
						setPeerNameToInput
						selectedProps={{
							className: "flex flex-row gap-xs items-center",
						}}
					/>
					<Icon className="size-icon-2xl" name="arrow-right" />
					<PeersSuggest
						label={t("transfer.form.to.label")}
						selected={toId}
						isDisabled={isDisabled}
						onPeerClick={onToClick}
						closeOnSelect
						setPeerNameToInput
						selectedProps={{
							className: "flex flex-row gap-xs items-center",
						}}
					/>
				</View>
				{fromId ? (
					<DebtsListForm
						key={fromId}
						fromPeerId={fromId}
						toPeerId={toId}
						submit={status === "partial" ? undefined : submit}
						isDisabled={isDisabled}
					/>
				) : null}
			</Overlay>
			{status === "partial" ? (
				<Button
					onPress={() => {
						void retry();
					}}
				>
					{t("partialAdd.retry")}
				</Button>
			) : null}
		</>
	);
};
