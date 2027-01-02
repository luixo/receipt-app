import React from "react";

import type {
	FormApi,
	FormAsyncValidateOrFn,
	FormValidateOrFn,
} from "@tanstack/react-form";
import {
	skipToken,
	useMutation,
	useQueryClient,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type z from "zod";

import { CurrencyInput } from "~app/components/app/currency-input";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import {
	ActionsHooksContext,
	ReceiptContext,
} from "~app/features/receipt-components/context";
import {
	ReceiptItems,
	SkeletonAddReceiptItemController,
} from "~app/features/receipt-components/receipt-items";
import { ReceiptParticipants } from "~app/features/receipt-components/receipt-participants";
import type { Payer } from "~app/features/receipt-components/state";
import { useNavigate } from "~app/hooks/navigation";
import { useParticipants } from "~app/hooks/use-participants";
import { useSsrNow } from "~app/hooks/use-ssr-value";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useAppForm, useTypedValues } from "~app/utils/forms";
import { rescaleMinor } from "~app/utils/money";
import { useTRPC } from "~app/utils/trpc";
import { priceSchema } from "~app/utils/validation";
import { Button } from "~components/button";
import { DateInput } from "~components/date-input";
import { addToast } from "~components/toast";
import type { PeerId } from "~db/ids";
import { options as receiptsAddOptions } from "~mutations/receipts/add";
import { currencyDigits } from "~utils/currency-data";
import type { UseStateReturn } from "~utils/react";

import { useActionsHooks, useAddReceiptContext } from "./hooks";
import type { Form, Item, Participant } from "./state";
import { formSchema } from "./state";

const ContextedAddReceipt = suspendedFallback<{
	formStore: FormApi<
		Form,
		typeof formSchema,
		typeof formSchema,
		FormAsyncValidateOrFn<Form> | undefined,
		FormValidateOrFn<Form> | undefined,
		FormAsyncValidateOrFn<Form> | undefined,
		typeof formSchema,
		FormAsyncValidateOrFn<Form> | undefined,
		FormValidateOrFn<Form> | undefined,
		FormAsyncValidateOrFn<Form> | undefined,
		FormAsyncValidateOrFn<Form> | undefined
	>["store"];
	defaultFormValues: Pick<z.infer<typeof formSchema>, "name" | "issued">;
	itemsState: UseStateReturn<Item[]>;
	participantsState: UseStateReturn<Participant[]>;
	payersState: UseStateReturn<Payer[]>;
	isPending: boolean;
}>(
	({
		formStore,
		defaultFormValues,
		itemsState: [items, setItems],
		participantsState: [rawParticipants, setParticipants],
		payersState: [payers, setPayers],
		isPending,
	}) => {
		const trpc = useTRPC();
		const { data: user } = useSuspenseQuery(trpc.user.get.queryOptions());
		const selfPeerId = user.user.id as PeerId;
		const formValues = useTypedValues(formStore, defaultFormValues);
		const receiptId = React.useId();
		const participants = useParticipants({
			id: receiptId,
			createdAt: Temporal.Now.zonedDateTimeISO(),
			issued: formValues.issued,
			currencyCode: formValues.currencyCode ?? "???",
			participants: rawParticipants,
			items,
			ownerPeerId: selfPeerId,
			selfPeerId,
			payers,
			debts: {
				direction: "outcoming",
				debts: [],
			},
		});
		const actionsHooks = useActionsHooks(setItems, setParticipants, setPayers);
		const addReceiptContext = useAddReceiptContext(
			formValues,
			receiptId,
			selfPeerId,
			payers,
			items,
			participants,
			isPending,
		);
		return (
			<ReceiptContext value={addReceiptContext}>
				<ActionsHooksContext value={actionsHooks}>
					<ReceiptParticipants />
					<ReceiptItems />
				</ActionsHooksContext>
			</ReceiptContext>
		);
	},
	() => {
		const { t } = useTranslation("receipts");
		return (
			<>
				<Button isDisabled>{t("participants.addButton")}</Button>
				<SkeletonAddReceiptItemController />
			</>
		);
	},
);

export const AddReceipt = () => {
	const { t } = useTranslation("receipts");
	const trpc = useTRPC();
	const navigate = useNavigate();
	const ssrNow = useSsrNow();

	const queryClient = useQueryClient();
	const optimisticUser = queryClient.getQueryData(
		trpc.user.get.queryOptions().queryKey,
	);
	const addReceiptMutation = useMutation(
		trpc.receipts.add.mutationOptions(
			useTrpcMutationOptions(receiptsAddOptions, {
				context: optimisticUser
					? { selfUserId: optimisticUser.user.id }
					: skipToken,
				onSuccess: ({ id }) =>
					navigate({ to: "/receipts/$id", params: { id }, replace: true }),
			}),
		),
	);

	/* oxlint-disable react/hook-use-state */
	const itemsState = React.useState<Item[]>([]);
	const participantsState = React.useState<Participant[]>([]);
	const payersState = React.useState<Payer[]>([]);
	/* oxlint-enable react/hook-use-state */

	// If we preloaded top currency codes for receipts - we can initialize our form with it
	const optimisticCurrencyCode = queryClient.getQueryData(
		trpc.currency.top.queryOptions({
			options: { type: "receipts" },
		}).queryKey,
	)?.items[0]?.currencyCode;
	const defaultValues = {
		name: "",
		issued: Temporal.Now.plainDateISO(),
		currencyCode: optimisticCurrencyCode,
	} satisfies Partial<Form>;
	const form = useAppForm({
		defaultValues: defaultValues as Form,
		validators: {
			onMount: formSchema,
			onChange: formSchema,
			onSubmit: formSchema,
		},
		onSubmit: ({ value }) => {
			addReceiptMutation.mutate({
				name: value.name,
				currencyCode: value.currencyCode,
				issued: value.issued,
				items: itemsState[0].map(
					({ name, price, quantity, consumers, payers }) => ({
						name,
						price,
						quantity,
						consumers: consumers.map(({ peerId, part }) => ({ peerId, part })),
						payers: payers.map(({ peerId, part }) => ({ peerId, part })),
					}),
				),
				participants: participantsState[0].map(({ peerId, role }) => ({
					peerId,
					role,
				})),
				payers: payersState[0].map(({ peerId, part }) => ({
					peerId,
					part,
				})),
			});
		},
	});

	const formId = React.useId();

	return (
		<form.AppForm>
			<form.Form id={formId} className="flex flex-col gap-md">
				<form.AppField name="name">
					{(field) => (
						<field.TextField
							label={t("receipt.form.name.label")}
							value={field.state.value}
							onValueChange={field.setValue}
							name={field.name}
							onBlur={field.handleBlur}
							isRequired
							mutation={addReceiptMutation}
							fieldError={
								field.state.meta.isDirty ? field.state.meta.errors : undefined
							}
						/>
					)}
				</form.AppField>
				<form.AppField name="currencyCode">
					{(field) => (
						<CurrencyInput
							mutation={addReceiptMutation}
							topQueryOptions={{ type: "receipts" }}
							value={field.state.value}
							onValueChange={(code) => {
								const from = field.state.value;
								if (currencyDigits(from) !== currencyDigits(code)) {
									const items = itemsState[0].map((item) => ({
										...item,
										price: rescaleMinor(item.price, from, code),
									}));
									const invalid = items.find(
										({ price }) => !priceSchema.safeParse(price).success,
									);
									if (invalid) {
										addToast({
											color: "danger",
											title: t("add.currencyUnchanged"),
											description: t(
												invalid.price === 0n
													? "add.priceRoundsToZero"
													: "add.priceTooLarge",
												{ item: invalid.name, currency: code },
											),
										});
										return;
									}
									itemsState[1](items);
								}
								field.setValue(code);
							}}
						/>
					)}
				</form.AppField>
				<form.AppField name="issued">
					{(field) => (
						<DateInput
							label={t("receipt.form.issued.label")}
							name="issued-date"
							value={ssrNow?.toPlainDate() ?? field.state.value}
							onValueChange={field.setValue}
							mutation={addReceiptMutation}
						/>
					)}
				</form.AppField>
			</form.Form>
			<ContextedAddReceipt
				formStore={form.store}
				defaultFormValues={defaultValues}
				itemsState={itemsState}
				participantsState={participantsState}
				payersState={payersState}
				isPending={addReceiptMutation.isPending}
			/>
			<form.Subscribe selector={(state) => state.canSubmit}>
				{(canSubmit) => (
					<Button
						className="mt-md"
						isDisabled={!canSubmit || addReceiptMutation.isPending}
						isPending={addReceiptMutation.isPending}
						type="submit"
						form={formId}
					>
						{t("add.saveButton")}
					</Button>
				)}
			</form.Subscribe>
		</form.AppForm>
	);
};
