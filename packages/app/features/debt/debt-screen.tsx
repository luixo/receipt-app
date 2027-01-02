import React from "react";

import {
	useIsMutating,
	useMutation,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { CurrenciesPicker } from "~app/components/app/currencies-picker";
import { SkeletonCurrencyInput } from "~app/components/app/currency-input";
import { DebtSyncStatus } from "~app/components/app/debt-sync-status";
import { LoadablePeer } from "~app/components/app/loadable-peer";
import { SkeletonPeer } from "~app/components/app/peer";
import {
	SignButtonGroup,
	SkeletonSignButtonGroup,
} from "~app/components/app/sign-button-group";
import { PageHeader } from "~app/components/page-header";
import {
	RemoveButton,
	RemoveButtonSkeleton,
} from "~app/components/remove-button";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { getPathHooks, useNavigate } from "~app/hooks/navigation";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { formatCurrency, getCurrencySymbol } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { useAppForm } from "~app/utils/forms";
import { rescaleMinor } from "~app/utils/money";
import { skeletonSamples } from "~app/utils/skeleton-samples";
import { useTRPC } from "~app/utils/trpc";
import { debtAmountSchema, debtNoteSchema } from "~app/utils/validation";
import { BackLink } from "~components/back-link";
import { Button } from "~components/button";
import { DateInput } from "~components/date-input";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";
import { SaveButton } from "~components/save-button";
import { SkeletonDateInput } from "~components/skeleton-date-input";
import { SkeletonInput } from "~components/skeleton-input";
import { SkeletonNumberInput } from "~components/skeleton-number-input";
import { addToast } from "~components/toast";
import { View } from "~components/view";
import type { DebtId, PeerId } from "~db/ids";
import { options as debtsRemoveOptions } from "~mutations/debts/remove";
import { options as debtsUpdateOptions } from "~mutations/debts/update";
import { absBigInt } from "~utils/bigint";
import { currencyDigits } from "~utils/currency-data";
import { useRng } from "~utils/random";

import { DebtControlButtons } from "./debt-control-buttons";

type HeaderProps = {
	peerId?: PeerId;
} & Omit<React.ComponentProps<typeof PageHeader>, "startContent">;

const Header: React.FC<HeaderProps> = ({ peerId, ...rest }) => (
	<PageHeader
		startContent={
			peerId ? (
				<BackLink to="/debts/peer/$id" params={{ id: peerId }} />
			) : undefined
		}
		{...rest}
	/>
);

const DebtCurrencyInput = suspendedFallback<{
	debtId: DebtId;
	isLoading: boolean;
	onCurrencyChange: (nextCode: CurrencyCode) => (() => void) | undefined;
}>(
	({ debtId, isLoading, onCurrencyChange }) => {
		const { t } = useTranslation("debts");
		const trpc = useTRPC();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		const locale = useLocale();
		const [
			isModalOpen,
			{
				switchValue: switchModalOpen,
				setTrue: openModal,
				setFalse: closeModal,
			},
		] = useBooleanState();

		const updateReceiptMutation = useMutation(
			trpc.debts.update.mutationOptions(
				useTrpcMutationOptions(debtsUpdateOptions, {
					context: { currDebt: debt },
					meta: { amountEditDebtId: debtId },
				}),
			),
		);
		const saveCurrencyCode = React.useCallback(
			(nextCurrencyCode: CurrencyCode) => {
				closeModal();
				if (nextCurrencyCode === debt.currencyCode) {
					return;
				}
				const nextAmount = rescaleMinor(
					debt.amount,
					debt.currencyCode,
					nextCurrencyCode,
				);
				if (!debtAmountSchema.safeParse(nextAmount).success) {
					addToast({
						color: "danger",
						title: t("debt.currencyUnchanged"),
						description: t(
							nextAmount === 0n
								? "debt.amountRoundsToZero"
								: "debt.amountTooLarge",
							{ currency: nextCurrencyCode },
						),
					});
					return;
				}
				const restoreDraft = onCurrencyChange(nextCurrencyCode);
				updateReceiptMutation.mutate(
					{ id: debt.id, update: { currencyCode: nextCurrencyCode } },
					{ onError: restoreDraft },
				);
			},
			[
				updateReceiptMutation,
				debt.id,
				debt.amount,
				debt.currencyCode,
				t,
				closeModal,
				onCurrencyChange,
			],
		);

		return (
			<>
				<Button
					variant="ghost"
					onPress={openModal}
					isDisabled={isLoading}
					isPending={updateReceiptMutation.isPending}
					isIconOnly
					testID="currency-trigger-button"
				>
					{getCurrencySymbol(locale, debt.currencyCode)}
				</Button>
				<CurrenciesPicker
					selectedCurrencyCode={debt.currencyCode}
					onChange={saveCurrencyCode}
					modalOpen={isModalOpen}
					switchModalOpen={switchModalOpen}
					topQueryOptions={{ type: "debts" }}
				/>
			</>
		);
	},
	<SkeletonCurrencyInput />,
);

const DebtAmountInput = suspendedFallback<{
	debtId: DebtId;
	isLoading: boolean;
}>(
	({ debtId, isLoading }) => {
		const { t } = useTranslation("debts");
		const trpc = useTRPC();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		const absoluteAmount = absBigInt(debt.amount);

		const updateMutation = useMutation(
			trpc.debts.update.mutationOptions(
				useTrpcMutationOptions(debtsUpdateOptions, {
					context: { currDebt: debt },
					meta: { amountEditDebtId: debtId },
				}),
			),
		);
		const defaultValues: { value: bigint | null } = { value: absoluteAmount };
		const form = useAppForm({
			defaultValues,
			validators: { onChange: z.object({ value: debtAmountSchema }) },
			onSubmit: ({ value }) => {
				const amount = value.value;
				if (amount === null) {
					return;
				}
				updateMutation.mutate({
					id: debt.id,
					update: { amount: debt.amount < 0n ? -amount : amount },
				});
			},
		});
		const onCurrencyChange = React.useCallback(
			(nextCurrencyCode: CurrencyCode) => {
				const draft = form.getFieldValue("value");
				if (
					form.state.isDirty &&
					draft !== null &&
					currencyDigits(debt.currencyCode) !== currencyDigits(nextCurrencyCode)
				) {
					form.setFieldValue(
						"value",
						rescaleMinor(draft, debt.currencyCode, nextCurrencyCode),
					);
					return () => form.setFieldValue("value", draft);
				}
				return undefined;
			},
			[debt.currencyCode, form],
		);

		return (
			<form.AppField name="value">
				{(field) => (
					<field.NumberField
						valueType="bigint"
						value={field.state.value}
						onValueChange={field.setValue}
						name={field.name}
						onBlur={field.handleBlur}
						fieldError={
							field.state.meta.isDirty ? field.state.meta.errors : undefined
						}
						aria-label={t("debt.form.amount.label")}
						mutation={updateMutation}
						isDisabled={isLoading}
						minValue={0n}
						fractionDigits={currencyDigits(debt.currencyCode)}
						endContent={
							<View className="flex flex-row gap-xs">
								<DebtCurrencyInput
									debtId={debtId}
									isLoading={isLoading}
									onCurrencyChange={onCurrencyChange}
								/>
								{absoluteAmount === field.state.value ? null : (
									<form.Subscribe selector={(state) => state.canSubmit}>
										{(canSubmit) => (
											<SaveButton
												title={t("debt.form.amount.saveButton")}
												onPress={() => {
													void field.form.handleSubmit();
												}}
												isPending={updateMutation.isPending}
												isDisabled={isLoading || !canSubmit}
											/>
										)}
									</form.Subscribe>
								)}
							</View>
						}
						variant="secondary"
					/>
				)}
			</form.AppField>
		);
	},
	() => {
		const { t } = useTranslation("debts");
		const rng = useRng();
		return (
			<SkeletonNumberInput
				aria-label={t("debt.form.amount.label")}
				sample={String(rng(100, 50_000) / 100)}
				endContent={<SkeletonCurrencyInput />}
				variant="secondary"
			/>
		);
	},
);

const DebtDateInput = suspendedFallback<{
	debtId: DebtId;
	isLoading: boolean;
}>(
	({ debtId, isLoading: isDisabled }) => {
		const trpc = useTRPC();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		const updateMutation = useMutation(
			trpc.debts.update.mutationOptions(
				useTrpcMutationOptions(debtsUpdateOptions, {
					context: { currDebt: debt },
				}),
			),
		);

		const saveDate = React.useCallback(
			(nextDate: Temporal.PlainDate) => {
				if (Temporal.PlainDate.compare(nextDate, debt.timestamp) === 0) {
					return;
				}
				updateMutation.mutate({
					id: debt.id,
					update: { timestamp: nextDate },
				});
			},
			[updateMutation, debt.id, debt.timestamp],
		);

		return (
			<DateInput
				value={debt.timestamp}
				onValueChange={saveDate}
				mutation={updateMutation}
				isDisabled={isDisabled}
			/>
		);
	},
	<SkeletonDateInput />,
);

const DebtNoteInput = suspendedFallback<{
	debtId: DebtId;
	isLoading: boolean;
}>(
	({ debtId, isLoading }) => {
		const { t } = useTranslation("debts");
		const trpc = useTRPC();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		const updateMutation = useMutation(
			trpc.debts.update.mutationOptions(
				useTrpcMutationOptions(debtsUpdateOptions, {
					context: { currDebt: debt },
				}),
			),
		);
		const form = useAppForm({
			defaultValues: { value: debt.note },
			validators: { onChange: z.object({ value: debtNoteSchema }) },
			onSubmit: ({ value }) => {
				updateMutation.mutate({ id: debt.id, update: { note: value.value } });
			},
		});

		return (
			<form.AppField name="value">
				{(field) => (
					<field.TextField
						value={field.state.value}
						onValueChange={field.setValue}
						name={field.name}
						onBlur={field.handleBlur}
						fieldError={
							field.state.meta.isDirty ? field.state.meta.errors : undefined
						}
						aria-label={t("debt.form.note.label")}
						mutation={updateMutation}
						isDisabled={isLoading}
						multiline
						endContent={
							debt.note === field.state.value ? null : (
								<form.Subscribe selector={(state) => state.canSubmit}>
									{(canSubmit) => (
										<SaveButton
											title={t("debt.form.note.saveButton")}
											onPress={() => {
												void field.form.handleSubmit();
											}}
											isPending={updateMutation.isPending}
											isDisabled={isLoading || !canSubmit}
										/>
									)}
								</form.Subscribe>
							)
						}
					/>
				)}
			</form.AppField>
		);
	},
	() => {
		const { t } = useTranslation("debts");
		return (
			<SkeletonInput
				sample={skeletonSamples.note}
				aria-label={t("debt.form.note.label")}
				multiline
			/>
		);
	},
);

type RemoveButtonProps = {
	debtId: DebtId;
	setLoading: (nextLoading: boolean) => void;
} & Omit<React.ComponentProps<typeof RemoveButton>, "mutation" | "onRemove">;

const DebtRemoveButton: React.FC<RemoveButtonProps> = suspendedFallback(
	({ setLoading, debtId, ...props }) => {
		const { t } = useTranslation("debts");
		const trpc = useTRPC();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		const navigate = useNavigate();
		const removeMutation = useMutation(
			trpc.debts.remove.mutationOptions(
				useTrpcMutationOptions(debtsRemoveOptions, {
					context: { debt },
					onSuccess: () =>
						navigate({
							to: "/debts/peer/$id",
							params: { id: debt.peerId },
							replace: true,
						}),
				}),
			),
		);
		React.useEffect(
			() => setLoading(removeMutation.isPending),
			[removeMutation.isPending, setLoading],
		);
		const removeDebt = React.useCallback(
			() => removeMutation.mutate({ id: debt.id }),
			[removeMutation, debt.id],
		);

		return (
			<RemoveButton
				mutation={removeMutation}
				onRemove={removeDebt}
				subtitle={t("debt.remove.confirmSubtitle")}
				noConfirm={debt.amount === 0n}
				{...props}
			>
				{t("debt.remove.button")}
			</RemoveButton>
		);
	},
	({ className }) => {
		const { t } = useTranslation("debts");
		return (
			<RemoveButtonSkeleton className={className}>
				{t("debt.remove.button")}
			</RemoveButtonSkeleton>
		);
	},
);

const DebtSignButtonGroup = suspendedFallback<{
	debtId: DebtId;
	disabled: boolean;
}>(
	({ debtId, disabled }) => {
		const trpc = useTRPC();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		const updateMutation = useMutation(
			trpc.debts.update.mutationOptions(
				useTrpcMutationOptions(debtsUpdateOptions, {
					context: { currDebt: debt },
					meta: { amountEditDebtId: debtId },
				}),
			),
		);
		const setDirection = React.useCallback(
			(direction: "positive" | "negative") => {
				if (
					(direction === "positive" && debt.amount >= 0) ||
					(direction === "negative" && debt.amount < 0)
				) {
					return;
				}
				return updateMutation.mutate({
					id: debt.id,
					update: { amount: -debt.amount },
				});
			},
			[updateMutation, debt.id, debt.amount],
		);
		return (
			<SignButtonGroup
				disabled={disabled}
				isPending={updateMutation.isPending}
				onUpdate={setDirection}
				direction={debt.amount >= 0 ? "positive" : "negative"}
			/>
		);
	},
	<SkeletonSignButtonGroup />,
);

const DebtHeader = suspendedFallback<{ debtId: DebtId }>(
	({ debtId }) => {
		const { t } = useTranslation("debts");
		const trpc = useTRPC();
		const locale = useLocale();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		const { data: peer } = useSuspenseQuery(
			trpc.peers.get.queryOptions({ id: debt.peerId }),
		);
		return (
			<Header
				peerId={debt.peerId}
				aside={<DebtControlButtons debt={debt} />}
				endContent={
					<>
						{peer.connectedUser ? (
							<DebtSyncStatus debt={debt} theirDebt={debt.their} size="lg" />
						) : null}
						{debt.receiptId ? (
							<ButtonLink
								to="/receipts/$id"
								params={{ id: debt.receiptId }}
								variant="outline"
								isIconOnly
							>
								<Icon name="receipt" className="size-icon" />
							</ButtonLink>
						) : null}
					</>
				}
			>
				{t("debt.header", {
					amount: formatCurrency(locale, debt.currencyCode, debt.amount),
				})}
			</Header>
		);
	},
	() => {
		const { t } = useTranslation("debts");
		return <Header>{t("debt.loading")}</Header>;
	},
);

const DebtPeer = suspendedFallback<{ debtId: DebtId }>(
	({ debtId }) => {
		const trpc = useTRPC();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		return <LoadablePeer className="self-start" id={debt.peerId} />;
	},
	<SkeletonPeer className="self-start" />,
);

const { useParams } = getPathHooks("/_protected/debts/$id");

export const DebtScreen = () => {
	const { id } = useParams();
	const [removing, setRemoving] = React.useState(false);
	const amountEdits = useIsMutating({
		predicate: ({ meta }) => meta?.amountEditDebtId === id,
	});
	const amountDisabled = removing || amountEdits !== 0;

	return (
		<>
			<DebtHeader debtId={id} />
			<DebtPeer debtId={id} />
			<DebtSignButtonGroup debtId={id} disabled={amountDisabled} />
			<DebtAmountInput debtId={id} isLoading={amountDisabled} />
			<DebtDateInput debtId={id} isLoading={removing} />
			<DebtNoteInput debtId={id} isLoading={removing} />
			<DebtRemoveButton
				className="self-end"
				debtId={id}
				isDisabled={amountDisabled}
				setLoading={setRemoving}
			/>
		</>
	);
};
