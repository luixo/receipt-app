import React from "react";

import { useTranslation } from "react-i18next";
import { z } from "zod";

import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import { useAppForm } from "~app/utils/forms";
import { useTRPC } from "~app/utils/trpc";
import {
	QUANTITY_DECIMALS,
	priceSchema,
	quantitySchema,
	receiptItemNameSchema,
	requiredMoneyField,
} from "~app/utils/validation";
import { Button } from "~components/button";
import { Card } from "~components/card";
import type { InputHandler } from "~components/input";
import { emptyInputHandler } from "~components/input.base";
import { View } from "~components/view";
import { currencyDigits } from "~utils/currency-data";

import { useActionsHooksContext, useReceiptContext } from "./context";

const formSchema = z.object({
	name: receiptItemNameSchema,
	price: requiredMoneyField(priceSchema, "validation.priceRequired"),
	quantity: quantitySchema,
});
type Form = z.infer<typeof formSchema>;

export const AddReceiptItemForm: React.FC = () => {
	const { t } = useTranslation("receipts");
	const { receiptId, receiptDisabled, currencyCode } = useReceiptContext();
	const { addItem } = useActionsHooksContext();
	const trpc = useTRPC();
	const addItemMutationState = useTrpcMutationState<"receiptItems.add">(
		trpc.receiptItems.add.mutationKey(),
		(vars) => vars.receiptId === receiptId,
	);
	const isPending = addItemMutationState?.status === "pending";
	const nameFieldRef = React.useRef<InputHandler>(emptyInputHandler);

	const defaultValues: Omit<Form, "price"> & { price: bigint | null } = {
		name: "",
		price: null,
		quantity: 1,
	};
	const form = useAppForm({
		defaultValues,
		validators: {
			onMount: formSchema,
			onChange: formSchema,
			onSubmit: formSchema,
		},
		onSubmit: ({ value }) => {
			if (value.price === null) {
				return;
			}
			addItem(value.name, value.price, value.quantity, {
				onSuccess: () => {
					form.reset(
						{ ...defaultValues, price: 0n },
						{ keepDefaultValues: true },
					);
					// There's a race condition between a field becoming enabled again and this focus
					setTimeout(() => nameFieldRef.current.focus(), 0);
				},
			});
		},
	});

	const changingCurrency =
		useTrpcMutationState<"receipts.update">(
			trpc.receipts.update.mutationKey(),
			({ id, update }) => id === receiptId && update.type === "currencyCode",
		)?.status === "pending";
	const confirmedCurrency = React.useRef(currencyCode);
	React.useEffect(() => {
		if (!changingCurrency && confirmedCurrency.current !== currencyCode) {
			confirmedCurrency.current = currencyCode;
			form.setFieldValue("price", 0n);
		}
	}, [changingCurrency, currencyCode, form]);

	const isDisabled = receiptDisabled || isPending || changingCurrency;

	return (
		<Card>
			<form.AppForm>
				<form.Form
					className="flex flex-col gap-md"
					aria-label={t("item.form.label")}
				>
					<View className="flex-col gap-xs md:flex-row md:gap-md">
						<form.AppField name="name">
							{(field) => (
								<field.TextField
									value={field.state.value}
									onValueChange={field.setValue}
									name={field.name}
									onBlur={field.handleBlur}
									label={t("item.form.name.label")}
									isRequired
									autoFocus
									fieldError={
										field.state.meta.isDirty
											? field.state.meta.errors
											: undefined
									}
									variant="secondary"
									mutation={addItemMutationState}
									isDisabled={isDisabled}
									ref={nameFieldRef}
								/>
							)}
						</form.AppField>
						<form.AppField name="price">
							{(field) => (
								<field.NumberField
									valueType="bigint"
									value={changingCurrency ? 0n : field.state.value}
									onValueChange={field.setValue}
									name={field.name}
									onBlur={field.handleBlur}
									isRequired
									minValue={0n}
									fractionDigits={currencyDigits(currencyCode)}
									label={t("item.form.price.label")}
									fieldError={
										field.state.meta.isDirty
											? field.state.meta.errors
											: undefined
									}
									variant="secondary"
									isDisabled={isDisabled}
								/>
							)}
						</form.AppField>
						<form.AppField name="quantity">
							{(field) => (
								<field.NumberField
									value={field.state.value}
									onValueChange={field.setValue}
									name={field.name}
									onBlur={field.handleBlur}
									isRequired
									minValue={0}
									fractionDigits={QUANTITY_DECIMALS}
									label={t("item.form.quantity.label")}
									variant="secondary"
									fieldError={
										field.state.meta.isDirty
											? field.state.meta.errors
											: undefined
									}
									isDisabled={isDisabled}
								/>
							)}
						</form.AppField>
					</View>
					<form.Subscribe
						selector={(state) => state.isDirty && state.canSubmit}
					>
						{(canSubmit) => (
							<Button
								isDisabled={!canSubmit || isDisabled}
								className="w-full"
								isPending={isPending}
								type="submit"
							>
								{t("item.form.saveButton")}
							</Button>
						)}
					</form.Subscribe>
				</form.Form>
			</form.AppForm>
		</Card>
	);
};
