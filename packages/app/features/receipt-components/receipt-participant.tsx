import React from "react";

import { skipToken, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { LoadablePeer } from "~app/components/app/loadable-peer";
import { PartButtons } from "~app/components/app/part-buttons";
import { RemoveButton } from "~app/components/remove-button";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useAutofocus } from "~app/hooks/use-autofocus";
import { useAutosave, useAutosaveEffect } from "~app/hooks/use-autosave";
import { useRoundParts } from "~app/hooks/use-decimals";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import type { Debt } from "~app/trpc-types";
import { formatCurrency } from "~app/utils/currency";
import { useAppForm } from "~app/utils/forms";
import type { Locale } from "~app/utils/locale";
import { useTRPC } from "~app/utils/trpc";
import { partSchema, partSchemaDecimal } from "~app/utils/validation";
import { Accordion, AccordionItem } from "~components/accordion";
import { Button } from "~components/button";
import { Divider } from "~components/divider";
import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { Tooltip } from "~components/tooltip";
import { getMutationLoading } from "~components/utils";
import { View } from "~components/view";
import type { DebtId } from "~db/ids";
import { round } from "~utils/math";
import { updateSetStateAction } from "~utils/react";

import { useActionsHooksContext, useReceiptContext } from "./context";
import { useCanEdit, useIsOwner } from "./hooks";
import { ReceiptParticipantRoleInput } from "./receipt-participant-role-input";
import type { Participant } from "./state";

const getParticipantError = (
	t: TFunction<"receipts">,
	participant: Participant,
	debt: Debt | undefined,
	hasConnectedUser: boolean,
	isOwner: boolean,
	isSelfParticipant: boolean,
	currencyCode: Debt["currencyCode"],
	locale: Locale,
) => {
	if (!isOwner && !isSelfParticipant) {
		// We don't have data on foreign debts with a foreign receipt
		return;
	}
	if (isOwner && isSelfParticipant) {
		// We don't have debt for ourselves
		return;
	}
	if (participant.balance === 0 && (!isOwner || !debt)) {
		return;
	}
	if (!debt) {
		// No debt has been propagated
		return {
			className: "text-warning",
			content: t("participant.errors.noOurs"),
		};
	}
	const expectedSum = isOwner ? participant.balance : -participant.balance;
	if (debt.currencyCode !== currencyCode || debt.amount !== expectedSum) {
		// Our debt is desynced from the receipt
		return {
			className: "text-danger",
			content: t("participant.errors.desyncedOurs", {
				actual: formatCurrency(locale, debt.currencyCode, debt.amount),
				expected: formatCurrency(locale, currencyCode, expectedSum),
			}),
		};
	}
	if (!hasConnectedUser) {
		// Debt is not syncable
		return;
	}
	if (!debt.their) {
		// Our debts exists, their does not
		return {
			className: "text-warning",
			content: t("participant.errors.noTheir"),
		};
	}
	if (
		debt.currencyCode !== debt.their.currencyCode ||
		debt.amount !== debt.their.amount
	) {
		// Our debt is desynced from their debt
		return {
			className: "text-warning",
			content: t("participant.errors.desyncedTheir", {
				actual: formatCurrency(
					locale,
					debt.their.currencyCode,
					debt.their.amount,
				),
				expected: formatCurrency(locale, debt.currencyCode, debt.amount),
			}),
		};
	}
	// In sync
};

const RenderParticipantError = suspendedFallback<{
	participant: Participant;
	debtId: DebtId | undefined;
	children: (error: ReturnType<typeof getParticipantError>) => React.ReactNode;
}>(
	({ children, participant, debtId }) => {
		const trpc = useTRPC();
		const { data: debt } = useQuery(
			trpc.debts.get.queryOptions(debtId ? { id: debtId } : skipToken, {
				enabled: Boolean(debtId),
			}),
		);
		const isOwner = useIsOwner();
		const { data: peer } = isOwner
			? useSuspenseQuery(
					trpc.peers.get.queryOptions({ id: participant.peerId }),
				)
			: { data: null };
		const { t } = useTranslation("receipts");
		const { selfPeerId, currencyCode } = useReceiptContext();
		const locale = useLocale();
		const error = getParticipantError(
			t,
			participant,
			debt,
			Boolean(peer?.connectedUser),
			isOwner,
			participant.peerId === selfPeerId,
			currencyCode,
			locale,
		);
		return children(error);
	},
	({ children }) => <>{children(undefined)}</>,
);

type Props = {
	participant: Participant;
	debtId?: DebtId;
};

export const ReceiptParticipant: React.FC<Props> = ({
	participant,
	debtId,
}) => {
	const { t } = useTranslation("receipts");
	const trpc = useTRPC();
	const {
		receiptId,
		receiptDisabled,
		currencyCode,
		renderParticipantActions,
		items,
		payers,
	} = useReceiptContext();
	const { removeParticipant, updatePayerPart, addPayer, removePayer } =
		useActionsHooksContext();
	const isOwner = useIsOwner();
	const canEditPayers = useCanEdit() && !receiptDisabled;

	const currentPart =
		payers.find((payer) => payer.peerId === participant.peerId)?.part ?? 0;
	const addPayerMutationState =
		useTrpcMutationState<"receiptItemConsumers.add">(
			trpc.receiptItemConsumers.add.mutationKey(),
			(vars) => vars.itemId === receiptId && vars.peerId === participant.peerId,
		);
	const removePayerMutationState =
		useTrpcMutationState<"receiptItemConsumers.remove">(
			trpc.receiptItemConsumers.remove.mutationKey(),
			(vars) => vars.itemId === receiptId && vars.peerId === participant.peerId,
		);
	const updatePayerMutationState =
		useTrpcMutationState<"receiptItemConsumers.update">(
			trpc.receiptItemConsumers.update.mutationKey(),
			(vars) => vars.itemId === receiptId && vars.peerId === participant.peerId,
		);
	const isPayerPending = getMutationLoading([
		addPayerMutationState,
		removePayerMutationState,
		updatePayerMutationState,
	]);
	const {
		onSuccess,
		onSubmit,
		onSubmitImmediate,
		updateElement,
		eagerToSubmitState,
	} = useAutosave({ isUpdatePending: isPayerPending });
	const form = useAppForm({
		defaultValues: { value: currentPart },
		validators: { onChange: z.object({ value: partSchema.or(z.literal(0)) }) },
		onSubmit: ({ value }) => {
			if (!canEditPayers || value.value === currentPart) {
				return;
			}
			if (value.value === 0) {
				removePayer(participant.peerId, { onSuccess });
			} else if (currentPart === 0 && value.value === 1) {
				addPayer(participant.peerId, value.value, { onSuccess });
			} else {
				updatePayerPart(participant.peerId, value.value, { onSuccess });
			}
		},
		listeners: {
			onBlur: onSubmitImmediate,
		},
	});
	useAutosaveEffect(form, { state: eagerToSubmitState });
	const { ref: inputRef, onKeyDownBlur } = useAutofocus({
		shouldFocus: true,
	});

	const removeParticipantMutationState =
		useTrpcMutationState<"receiptParticipants.remove">(
			trpc.receiptParticipants.remove.mutationKey(),
			(vars) =>
				vars.receiptId === receiptId && vars.peerId === participant.peerId,
		);
	const isPending = removeParticipantMutationState?.status === "pending";
	const removeReceiptParticipant = React.useCallback(() => {
		removeParticipant(participant.peerId);
		form.setFieldValue("value", 0);
	}, [form, participant.peerId, removeParticipant]);
	const onAddPayer = React.useCallback(() => {
		form.setFieldValue("value", 1);
		onSubmitImmediate();
	}, [form, onSubmitImmediate]);
	const roundParts = useRoundParts();
	const onPartUpdate = React.useCallback(
		(setStateAction: React.SetStateAction<number>) => {
			const value = Math.max(
				0,
				roundParts(
					updateSetStateAction(setStateAction, form.getFieldValue("value")),
				),
			);
			form.setFieldValue("value", value);
			if (value === 0) {
				onSubmitImmediate();
			} else {
				onSubmit();
			}
		},
		[form, onSubmit, onSubmitImmediate, roundParts],
	);

	const locale = useLocale();
	const disabled = participant.debt.items.length === 0;
	const totalPayParts = roundParts(
		payers.reduce((acc, { part }) => acc + part, 0),
	);

	return (
		<View testID="participant-row">
			<Accordion>
				<AccordionItem
					key="parts"
					textValue={t("participant.title", { peerId: participant.peerId })}
					endContent={
						isOwner ? (
							<RemoveButton
								aria-label={t("participants.remove.label")}
								onRemove={removeReceiptParticipant}
								isDisabled={receiptDisabled}
								mutation={{ isPending }}
								subtitle={t("participants.remove.confirmSubtitle")}
								noConfirm={participant.balance === 0}
								isIconOnly
							/>
						) : null
					}
					title={
						<View className="flex-1 flex-col items-start justify-between gap-xs sm:flex-row">
							<View className="flex max-w-full shrink flex-row items-center gap-2xs wrap-anywhere">
								{currentPart ? (
									<Icon name="money" className="size-icon text-accent" />
								) : null}
								<LoadablePeer
									className={
										disabled && !currentPart ? "opacity-50" : undefined
									}
									id={participant.peerId}
									foreign={!isOwner}
								/>
							</View>
							<View className="flex-row items-center self-stretch">
								<RenderParticipantError
									participant={participant}
									debtId={debtId}
								>
									{(error) => (
										<Tooltip content={error?.content} isDisabled={!error}>
											<View className="flex flex-col items-end">
												<Text
													className={error?.className}
													testID={
														error ? "participant-debt-warning" : undefined
													}
												>
													{formatCurrency(
														locale,
														currencyCode,
														round(participant.debt.total),
													)}
												</Text>
												{participant.payment.total === 0 ? null : (
													<Text>
														{t("participant.payedShort", {
															amount: formatCurrency(
																locale,
																currencyCode,
																round(participant.payment.total),
															),
														})}
													</Text>
												)}
											</View>
										</Tooltip>
									)}
								</RenderParticipantError>
							</View>
						</View>
					}
				>
					<View className="flex gap-sm">
						<View className="flex flex-col justify-between gap-md sm:flex-row sm:items-center">
							<View className="flex flex-row items-center gap-xs">
								<form.Subscribe selector={(state) => state.values.value}>
									{(currentValue) => {
										if (!canEditPayers) {
											return null;
										}
										return currentValue === 0 ? (
											<>
												<Button onPress={onAddPayer}>
													{t("participant.form.addPayerButton")}
												</Button>
												<View className="absolute -top-0.5 -right-0.5">
													{updateElement}
												</View>
											</>
										) : (
											<>
												<Text>{t("participant.payedInfix")}</Text>
												<PartButtons
													updatePart={onPartUpdate}
													downDisabled={currentValue <= 0}
												>
													<form.AppField name="value">
														{(field) => (
															<field.NumberField
																ref={inputRef}
																value={field.state.value}
																onValueChange={field.setValue}
																name={field.name}
																onBlur={field.handleBlur}
																fieldError={
																	field.state.meta.isDirty
																		? field.state.meta.errors
																		: undefined
																}
																onKeyPress={onKeyDownBlur}
																className="w-28"
																aria-label={t(
																	"participant.form.payerPart.label",
																)}
																mutation={[
																	addPayerMutationState,
																	removePayerMutationState,
																	updatePayerMutationState,
																]}
																continuousMutations
																fractionDigits={partSchemaDecimal}
																endContent={
																	<View className="flex flex-row items-center gap-2xs">
																		<Text className="shrink-0 self-center">
																			{t("participant.form.payerPart.postfix", {
																				parts: totalPayParts,
																			})}
																		</Text>
																		<View className="absolute -top-inset-2xs -right-inset-xs">
																			{updateElement}
																		</View>
																	</View>
																}
																variant="secondary"
															/>
														)}
													</form.AppField>
												</PartButtons>
											</>
										);
									}}
								</form.Subscribe>
							</View>
							<View className="flex flex-row items-center gap-xs self-end">
								{renderParticipantActions(participant)}
								<ReceiptParticipantRoleInput participant={participant} />
							</View>
						</View>
						{currentPart && items.length !== 0 ? <Divider /> : null}
						<View className="flex flex-col gap-sm">
							{currentPart && items.length !== 0 ? (
								<Text className="text-accent">
									{t("participant.payerPart", {
										amount: formatCurrency(
											locale,
											currencyCode,
											participant.payment.total,
										),
									})}
								</Text>
							) : null}
							<View>
								{currentPart && participant.debt.items.length > 1 ? (
									<Text className="text-accent">
										{t("participant.consumerPart", {
											amount: formatCurrency(
												locale,
												currencyCode,
												participant.debt.total,
											),
										})}
									</Text>
								) : null}
								{participant.debt.items.map((item) => {
									const matchedItem = items.find(
										({ id }) => id === item.itemId,
									);
									if (!matchedItem) {
										return null;
									}
									return (
										<Text key={matchedItem.id}>
											{t("participant.partDescription", {
												item: matchedItem.name,
												amount: formatCurrency(
													locale,
													currencyCode,
													round(item.sum),
												),
												extraSymbol: item.shortage === 0 ? "" : "+",
											})}
										</Text>
									);
								})}
							</View>
						</View>
					</View>
				</AccordionItem>
			</Accordion>
		</View>
	);
};
