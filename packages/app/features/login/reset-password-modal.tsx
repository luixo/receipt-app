import type React from "react";

import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useAppForm } from "~app/utils/forms";
import { useTRPC } from "~app/utils/trpc";
import { emailSchema } from "~app/utils/validation";
import { Button } from "~components/button";
import { Modal } from "~components/modal";
import { Text } from "~components/text";
import { options as resetPasswordIntentionsAddOptions } from "~mutations/reset-password-intentions/add";

const formSchema = z.object({ email: emailSchema });

export const RequestPasswordReset: React.FC<{
	required: boolean;
	email?: string;
}> = ({ required, email }) => {
	const { t } = useTranslation("login");
	const trpc = useTRPC();
	const mutation = useMutation(
		trpc.resetPasswordIntentions.add.mutationOptions(
			useTrpcMutationOptions(resetPasswordIntentionsAddOptions),
		),
	);
	const form = useAppForm({
		defaultValues: { email: email ?? "" },
		validators: {
			onMount: formSchema,
			onChange: formSchema,
			onSubmit: formSchema,
		},
		onSubmit: ({ value }) => mutation.mutate(value),
	});

	if (mutation.isSuccess) {
		return (
			<Text>
				{t("forgotPassword.modal.success", { email: mutation.variables.email })}
			</Text>
		);
	}
	return (
		<form.AppForm>
			<form.Form className="flex flex-col gap-md">
				{required ? <Text>{t("resetRequired.description")}</Text> : null}
				<form.AppField name="email">
					{(field) => (
						<field.TextField
							value={field.state.value}
							onValueChange={field.setValue}
							name={field.name}
							onBlur={field.handleBlur}
							label={t("forgotPassword.modal.form.email.label")}
							fieldError={
								field.state.meta.isDirty ? field.state.meta.errors : undefined
							}
							mutation={mutation}
						/>
					)}
				</form.AppField>
				<form.Subscribe selector={(state) => state.canSubmit}>
					{(canSubmit) => (
						<Button
							isDisabled={!canSubmit || mutation.isPending}
							isPending={mutation.isPending}
							type="submit"
						>
							{t("forgotPassword.modal.form.submit")}
						</Button>
					)}
				</form.Subscribe>
			</form.Form>
		</form.AppForm>
	);
};

type Props = {
	isModalOpen: boolean;
	requiredFor?: string;
	onClose: () => void;
};

export const ResetPasswordModal: React.FC<Props> = ({
	isModalOpen,
	requiredFor,
	onClose,
}) => {
	const { t } = useTranslation("login");
	const header = requiredFor
		? t("resetRequired.header")
		: t("forgotPassword.modal.header");
	return (
		<Modal
			isOpen={isModalOpen}
			label={header}
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			header={<Text variant="h3">{header}</Text>}
		>
			<RequestPasswordReset
				required={Boolean(requiredFor)}
				email={requiredFor}
			/>
		</Modal>
	);
};
