import React from "react";

import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { CurrencyInput } from "~app/components/app/currency-input";
import { PeersSuggest } from "~app/components/app/peers-suggest";
import { SignButtonGroup } from "~app/components/app/sign-button-group";
import type { Direction } from "~app/components/app/sign-button-group";
import { PageHeader } from "~app/components/page-header";
import { EmailVerificationCard } from "~app/features/email-verification/email-verification-card";
import { getPathHooks, useNavigate } from "~app/hooks/navigation";
import { useSsrNow } from "~app/hooks/use-ssr-value";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useAppForm } from "~app/utils/forms";
import { rescaleMinor } from "~app/utils/money";
import { useTRPC } from "~app/utils/trpc";
import {
	currencyCodeSchema,
	debtAmountSchema,
	debtNoteSchema,
	peerIdSchema,
	requiredMoneyField,
} from "~app/utils/validation";
import { BackLink } from "~components/back-link";
import { Button } from "~components/button";
import { DateInput } from "~components/date-input";
import { options as debtsAddOptions } from "~mutations/debts/add";
import { currencyDigits } from "~utils/currency-data";
import { temporalSchemas } from "~utils/temporal";

const formSchema = z.object({
	amount: requiredMoneyField(debtAmountSchema, "validation.amountRequired"),
	direction: z.literal(["negative", "positive"]),
	currencyCode: currencyCodeSchema,
	peerId: peerIdSchema,
	note: debtNoteSchema,
	timestamp: temporalSchemas.plainDate,
});

type Form = z.infer<typeof formSchema>;

const { useQueryState } = getPathHooks("/_protected/debts/add");

export const AddDebtScreen = () => {
	const [peerId, setPeerId] = useQueryState("peerId");
	const { t } = useTranslation("debts");
	const trpc = useTRPC();
	const navigate = useNavigate();
	const ssrNow = useSsrNow();

	const addMutation = useMutation(
		trpc.debts.add.mutationOptions(
			useTrpcMutationOptions(debtsAddOptions, {
				onSuccess: ({ id }) =>
					navigate({ to: "/debts/$id", params: { id }, replace: true }),
			}),
		),
	);

	const defaultValues: Omit<Form, "amount" | "currencyCode" | "peerId"> & {
		amount: bigint | null;
		currencyCode?: Form["currencyCode"];
		peerId?: Form["peerId"];
	} = {
		amount: null,
		note: "",
		direction: "positive",
		timestamp: Temporal.Now.plainDateISO(),
		peerId: undefined,
	};

	const form = useAppForm({
		defaultValues,
		validators: {
			onMount: formSchema,
			onChange: formSchema,
			onSubmit: formSchema,
		},
		onSubmit: ({ value }) => {
			const debt = formSchema.parse(value);
			addMutation.mutate({
				note: debt.note,
				currencyCode: debt.currencyCode,
				peerId: debt.peerId,
				amount: debt.direction === "positive" ? debt.amount : -debt.amount,
				timestamp: debt.timestamp,
			});
		},
	});

	React.useEffect(() => {
		if (form.getFieldValue("peerId") === peerId) {
			return;
		}
		if (peerId) {
			form.setFieldValue("peerId", peerId, { dontRunListeners: true });
		} else {
			form.resetField("peerId");
			void form.validate("change");
		}
	}, [form, peerId]);

	const onDirectionUpdate = React.useCallback(
		(direction: Direction) => form.setFieldValue("direction", direction),
		[form],
	);

	return (
		<>
			<PageHeader startContent={<BackLink to="/debts" />}>
				{t("add.title")}
			</PageHeader>
			<EmailVerificationCard />
			<form.AppForm>
				<form.Form className="flex flex-col gap-md">
					<form.Subscribe selector={(state) => state.values.direction}>
						{(direction) => (
							<SignButtonGroup
								isPending={addMutation.isPending}
								onUpdate={onDirectionUpdate}
								direction={direction}
							/>
						)}
					</form.Subscribe>
					<form.Subscribe selector={(state) => state.values.currencyCode}>
						{(currencyCode) => (
							<form.AppField name="amount">
								{(field) => (
									<field.NumberField
										valueType="bigint"
										value={field.state.value}
										onValueChange={field.setValue}
										name={field.name}
										onBlur={field.handleBlur}
										isRequired
										minValue={0n}
										label={t("add.form.amount.label")}
										isDisabled={addMutation.isPending}
										fieldError={
											field.state.meta.isDirty
												? field.state.meta.errors
												: undefined
										}
										fractionDigits={currencyDigits(currencyCode ?? "")}
									/>
								)}
							</form.AppField>
						)}
					</form.Subscribe>
					<form.AppField name="currencyCode">
						{(field) => (
							<CurrencyInput
								mutation={addMutation}
								topQueryOptions={{ type: "debts" }}
								value={field.state.value}
								onValueChange={(code) => {
									const amount = form.getFieldValue("amount");
									if (amount !== null) {
										form.setFieldValue(
											"amount",
											rescaleMinor(amount, field.state.value ?? "", code),
										);
									}
									field.setValue(code);
								}}
							/>
						)}
					</form.AppField>
					<form.AppField
						name="peerId"
						listeners={{
							onChange: ({ value }) => setPeerId(value),
						}}
					>
						{(field) => (
							<PeersSuggest
								selected={field.state.value}
								isDisabled={addMutation.isPending}
								onPeerClick={(nextPeerId) => {
									if (nextPeerId === field.state.value) {
										form.resetField("peerId");
										void form.validate("change");
										// Unfortunately, resetting field doesn't emit a listener event
										setPeerId(undefined);
									} else {
										field.setValue(nextPeerId);
									}
								}}
								closeOnSelect
							/>
						)}
					</form.AppField>
					<form.AppField name="timestamp">
						{(field) => (
							<DateInput
								value={ssrNow?.toPlainDate() ?? field.state.value}
								onValueChange={field.setValue}
								mutation={addMutation}
							/>
						)}
					</form.AppField>
					<form.AppField name="note">
						{(field) => (
							<field.TextField
								label={t("add.form.note.label")}
								value={field.state.value}
								onValueChange={field.setValue}
								name={field.name}
								onBlur={field.handleBlur}
								isRequired
								mutation={addMutation}
								fieldError={
									field.state.meta.isDirty ? field.state.meta.errors : undefined
								}
							/>
						)}
					</form.AppField>
					<form.Subscribe selector={(state) => state.canSubmit}>
						{(canSubmit) => (
							<Button
								className="mt-md"
								isDisabled={!canSubmit || addMutation.isPending}
								isPending={addMutation.isPending}
								type="submit"
							>
								{t("add.form.submitButton")}
							</Button>
						)}
					</form.Subscribe>
				</form.Form>
			</form.AppForm>
		</>
	);
};
