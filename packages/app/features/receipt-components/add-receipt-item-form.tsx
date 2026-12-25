import React from "react";

import { useTranslation } from "react-i18next";
import { z } from "zod";

import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import { useAppForm } from "~app/utils/forms";
import { parseMinor } from "~app/utils/money";
import { useTRPC } from "~app/utils/trpc";
import {
	moneyInputSchema,
	quantitySchema,
	quantitySchemaDecimal,
	receiptItemNameSchema,
} from "~app/utils/validation";
import { Button } from "~components/button";
import { Card } from "~components/card";
import type { InputHandler } from "~components/input";
import { emptyInputHandler } from "~components/input.base";
import { View } from "~components/view";

import { useActionsHooksContext, useReceiptContext } from "./context";

const makeFormSchema = (currencyCode: string) =>
	z.object({
		name: receiptItemNameSchema,
		price: moneyInputSchema(currencyCode, "price"),
		quantity: quantitySchema,
	});
type Form = z.input<ReturnType<typeof makeFormSchema>>;

export const AddReceiptItemForm: React.FC = () => {
	const { t } = useTranslation("receipts");
	const { receiptId, receiptDisabled, currencyCode } = useReceiptContext();
	const formSchema = makeFormSchema(currencyCode);
	const { addItem } = useActionsHooksContext();
	const trpc = useTRPC();
	const addItemMutationState = useTrpcMutationState<"receiptItems.add">(
		trpc.receiptItems.add.mutationKey(),
		(vars) => vars.receiptId === receiptId,
	);
	const isPending = addItemMutationState?.status === "pending";
	const nameFieldRef = React.useRef<InputHandler>(emptyInputHandler);

	const defaultValues: Partial<Form> = {
		name: "",
		price: "",
		quantity: 1,
	};
	const form = useAppForm({
		defaultValues: defaultValues as Form,
		validators: {
			onMount: formSchema,
			onChange: formSchema,
			onSubmit: formSchema,
		},
		onSubmit: ({ value }) => {
			const price = parseMinor(value.price, currencyCode);
			if (price === undefined) {
				return;
			}
			addItem(value.name, price, value.quantity, {
				onSuccess: () => {
					form.reset(
						{ ...(defaultValues as Form), price: "0" },
						{ keepDefaultValues: true },
					);
					// There's a race condition between a field becoming enabled again and this focus
					setTimeout(() => nameFieldRef.current.focus(), 0);
				},
			});
		},
	});

	const isDisabled = receiptDisabled || isPending;

	return (
		<Card>
			<form.AppForm>
				<form.Form
					className="flex flex-col gap-4"
					aria-label={t("item.form.label")}
				>
					<View className="flex-col gap-2 md:flex-row md:gap-4">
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
									ref={nameFieldRef}
								/>
							)}
						</form.AppField>
						<form.AppField name="price">
							{(field) => (
								<field.MoneyField
									value={field.state.value}
									onValueChange={field.setValue}
									name={field.name}
									onBlur={field.handleBlur}
									isRequired
									currencyCode={currencyCode}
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
									fractionDigits={quantitySchemaDecimal}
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
					<form.Subscribe selector={(state) => state.canSubmit}>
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
