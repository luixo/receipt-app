import React from "react";

import { skipToken, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { entries, pullObject } from "remeda";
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
import { getCurrencySymbol } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { useAppForm } from "~app/utils/forms";
import { majorText, parseMinor } from "~app/utils/money";
import { useTRPC } from "~app/utils/trpc";
import { currencyCodeSchema, moneyInputSchema } from "~app/utils/validation";
import { BackLink } from "~components/back-link";
import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { Overlay } from "~components/overlay";
import { Skeleton } from "~components/skeleton";
import { SkeletonNumberInput } from "~components/skeleton-number-input";
import { Spinner } from "~components/spinner";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";
import type { PeerId } from "~db/ids";

const formSchema = z
	.record(currencyCodeSchema, z.string())
	.superRefine((record, ctx) => {
		let nonZero = false;
		for (const [code, text] of entries(record)) {
			const parsed = moneyInputSchema(code, "debtAmount", true).safeParse(text);
			if (!parsed.success) {
				for (const issue of parsed.error.issues) {
					ctx.addIssue({ ...issue, path: [code] });
				}
			} else if (parsed.data) {
				nonZero = true;
			}
		}
		if (!nonZero) {
			ctx.addIssue({ code: "custom", message: "No non-zero transfers" });
		}
	});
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
		const nonResolvedDebts = fromPeerData.items.filter(
			(element) => element.sum,
		);
		const aggregatedDebts = showResolvedDebts
			? fromPeerData.items
			: nonResolvedDebts;

		const allCurrenciesWithSums = React.useMemo(
			() => [
				...aggregatedDebts,
				...extraCurrencyCodes.map((currencyCode) => ({
					currencyCode,
					sum: null,
				})),
			],
			[aggregatedDebts, extraCurrencyCodes],
		);
		const locale = useLocale();
		const form = useAppForm({
			defaultValues: pullObject(
				aggregatedDebts,
				(item) => item.currencyCode,
				() => "0",
			) satisfies Form,
			validators: {
				onMount: formSchema,
				onChange: formSchema,
				onSubmit: formSchema,
			},
			onSubmit: ({ value }) => {
				const timestamp = Temporal.Now.plainDateISO();
				if (!toPeer) {
					throw new Error(`Expected to have target peer`);
				}
				return submit?.(
					allCurrenciesWithSums.flatMap(({ currencyCode }) => {
						const amount = parseMinor(value[currencyCode] ?? "0", currencyCode);
						if (!amount) {
							return [];
						}
						const fromMutationVars = {
							note: t("transfer.defaultNoteTo", {
								peer: toPeer.publicName || toPeer.name,
							}),
							currencyCode,
							peerId: fromPeerId,
							amount: -amount,
							timestamp,
						};
						const toMutationVars = {
							note: t("transfer.defaultNoteFrom", {
								peer: fromPeer.publicName || fromPeer.name,
							}),
							currencyCode,
							peerId: toPeer.id,
							amount,
							timestamp,
						};
						return [fromMutationVars, toMutationVars];
					}),
				);
			},
		});
		const setAllMax = React.useCallback(() => {
			for (const { currencyCode, sum } of allCurrenciesWithSums) {
				if (sum !== null) {
					form.setFieldValue(
						transformCurrencyCode(currencyCode),
						majorText(sum, currencyCode),
					);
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
				form.setFieldValue(transformCurrencyCode(currencyCode), "0");
				closeCurrencyModal();
			},
			[closeCurrencyModal, form],
		);
		const hiddenCurrencies = React.useMemo(
			() => allCurrenciesWithSums.map(({ currencyCode }) => currencyCode),
			[allCurrenciesWithSums],
		);
		const removeExtraCurrencyCode = React.useCallback(
			(currencyCode: CurrencyCode) => {
				form.deleteField(transformCurrencyCode(currencyCode));
				void form.validate("change");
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
						className="flex flex-col gap-4"
						testID="debts-transfer-form"
					>
						<View className="flex gap-2">
							{allCurrenciesWithSums.length === 0 ? (
								<Text>{t("transfer.form.noDebts")}</Text>
							) : (
								<>
									<View className="flex-row gap-4 self-end">
										{fromPeerData.items.length ===
										nonResolvedDebts.length ? null : (
											<ShowResolvedDebtsOption isDisabled={isDisabled} />
										)}
										<Button
											variant="secondary"
											onPress={setAllMax}
											isDisabled={isDisabled}
										>
											{t("transfer.form.allMax")}
										</Button>
									</View>
									{allCurrenciesWithSums.map(({ currencyCode, sum }) => (
										<form.AppField
											key={currencyCode}
											name={transformCurrencyCode(currencyCode)}
										>
											{(field) => {
												const amount = parseMinor(
													field.state.value,
													currencyCode,
												);
												const currencySymbol = getCurrencySymbol(
													locale,
													currencyCode,
												);
												return (
													<View
														testID={`debts-transfer-amount-${currencyCode}`}
														className="flex items-center gap-2 sm:flex-row"
													>
														<Text className="flex-2">{currencySymbol}</Text>
														<field.MoneyField
															value={field.state.value}
															isDisabled={isDisabled}
															currencyCode={currencyCode}
															signed
															onValueChange={field.setValue}
															name={field.name}
															onBlur={field.handleBlur}
															fieldError={
																field.state.meta.isDirty
																	? field.state.meta.errors
																	: undefined
															}
															className={cn(
																"flex-6 rounded-xl border-2",
																amount
																	? amount > 0
																		? "border-credit"
																		: "border-debit"
																	: "border-transparent",
															)}
															aria-label={currencySymbol}
															startContent={
																<View
																	testID="debts-transfer-sign"
																	onPress={
																		!isDisabled && amount
																			? () =>
																					field.setValue(
																						majorText(-amount, currencyCode),
																					)
																			: undefined
																	}
																	className={cn(
																		"size-4 rounded-sm",
																		amount
																			? amount > 0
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
																		<Icon className="size-6" name="trash" />
																	</Button>
																) : (
																	<View
																		onPress={
																			isDisabled
																				? undefined
																				: () =>
																						field.setValue(
																							majorText(sum, currencyCode),
																						)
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
					hiddenCurrencies={hiddenCurrencies}
				/>
			</>
		);
	},
	() => {
		const { t } = useTranslation("debts");
		return (
			<View className="flex flex-col gap-4">
				<View className="flex gap-2">
					<Button variant="secondary" className="self-end">
						{t("transfer.form.allMax")}
					</Button>
					{Array.from({ length: 3 }).map((_, index) => (
						// oxlint-disable-next-line react/no-array-index-key
						<View className="flex items-center gap-2 sm:flex-row" key={index}>
							<Skeleton className="h-6 w-8 flex-2 rounded-md" />
							<SkeletonNumberInput
								className="flex-6"
								startContent={<View className="size-4 rounded-sm bg-default" />}
								defaultValue={0}
								endContent={
									<View className="cursor-pointer">
										<Text>{t("transfer.form.max")}</Text>
									</View>
								}
							/>
						</View>
					))}
				</View>
				<Button isDisabled>{t("transfer.form.submit")}</Button>
			</View>
		);
	},
);

const { useQueryState } = getPathHooks("/_protected/debts/transfer");

export const DebtsTransferScreen = () => {
	const [fromId, setFromId] = useQueryState("from");
	const [toId, setToId] = useQueryState("to");
	const { submit, retry, states } = useAddDebts(
		fromId && toId ? `${fromId}:${toId}` : undefined,
	);
	const isPending = states.some(({ status }) => status === "pending");
	const isPartial =
		!isPending &&
		states.some(({ status }) => status === "success") &&
		states.some(({ status }) => status === "error");
	const isDisabled = isPending || isPartial;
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
				className="gap-4"
				testID={isDisabled ? "suspended-overlay" : undefined}
				overlay={
					isPending ? <Spinner size="lg" /> : isPartial ? <View /> : null
				}
			>
				<View className="flex-row gap-2 self-center">
					<PeersSuggest
						label={t("transfer.form.from.label")}
						selected={fromId}
						isDisabled={isDisabled}
						onPeerClick={onFromClick}
						closeOnSelect
						setPeerNameToInput
						selectedProps={{ className: "flex flex-row gap-2 items-center" }}
					/>
					<Icon className="size-10" name="arrow-right" />
					<PeersSuggest
						label={t("transfer.form.to.label")}
						selected={toId}
						isDisabled={isDisabled}
						onPeerClick={onToClick}
						closeOnSelect
						setPeerNameToInput
						selectedProps={{ className: "flex flex-row gap-2 items-center" }}
					/>
				</View>
				{fromId ? (
					<DebtsListForm
						key={fromId}
						fromPeerId={fromId}
						toPeerId={toId}
						submit={isPartial ? undefined : submit}
						isDisabled={isDisabled}
					/>
				) : null}
			</Overlay>
			{isPartial ? (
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
