import React from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { PageHeader } from "~app/components/page-header";
import { useNavigate, usePush, useSearchParams } from "~app/hooks/navigation";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { isPasswordResetRequired } from "~app/utils/auth";
import { useAppForm } from "~app/utils/forms";
import { noBatchContext, useTRPC } from "~app/utils/trpc";
import { emailSchema, passwordSchema } from "~app/utils/validation";
import { Alert } from "~components/alert";
import { Button } from "~components/button";
import { Input } from "~components/input";
import { options as authLoginOptions } from "~mutations/auth/login";

import { ResetPasswordModal } from "./reset-password-modal";

const formSchema = z.object({ email: emailSchema, password: passwordSchema });
type Form = z.infer<typeof formSchema>;

export const LoginScreen = () => {
	const { bot, redirect: redirectUrl } = useSearchParams("__root__");
	const { t } = useTranslation(["login", "default"]);
	const trpc = useTRPC();
	const navigate = useNavigate();
	const push = usePush();
	const queryClient = useQueryClient();

	const [reset, setReset] = React.useState<{ requiredFor?: string }>();

	const loginMutation = useMutation(
		trpc.auth.login.mutationOptions(
			useTrpcMutationOptions(authLoginOptions, {
				onError: (error, { email }) => {
					if (isPasswordResetRequired(error)) {
						setReset({ requiredFor: email });
					}
				},
				onSuccess: () => {
					if (bot) {
						navigate({ to: "/bot", hash: true });
					} else {
						push(redirectUrl);
					}
					void queryClient.resetQueries();
				},
				trpc: { context: noBatchContext },
			}),
		),
	);

	const defaultValues: Partial<Form> = {};
	const form = useAppForm({
		defaultValues: defaultValues as Form,
		validators: {
			onMount: formSchema,
			onChange: formSchema,
			onSubmit: formSchema,
		},
		onSubmit: ({ value }) => loginMutation.mutate(value),
	});

	return (
		<>
			<PageHeader>{t("header")}</PageHeader>
			{bot ? (
				<Alert
					status="accent"
					title={t("titles.bot", { ns: "default" })}
					description={t(`botAlert.${bot}`)}
				/>
			) : null}
			<form.AppForm>
				<form.Form className="flex flex-col gap-md">
					<form.AppField name="email">
						{(field) => (
							<Input
								value={field.state.value}
								onValueChange={field.setValue}
								label={t("form.email.label")}
								fieldError={
									field.state.meta.isDirty ? field.state.meta.errors : undefined
								}
								mutation={loginMutation}
								type="email"
							/>
						)}
					</form.AppField>
					<form.AppField name="password">
						{(field) => (
							<Input
								value={field.state.value}
								onValueChange={field.setValue}
								label={t("form.password.label")}
								fieldError={
									field.state.meta.isDirty ? field.state.meta.errors : undefined
								}
								mutation={loginMutation}
								type="password"
							/>
						)}
					</form.AppField>

					<form.Subscribe selector={(state) => state.canSubmit}>
						{(canSubmit) => (
							<Button
								className="mt-md"
								fullWidth
								isDisabled={!canSubmit || loginMutation.isPending}
								isPending={loginMutation.isPending}
								type="submit"
							>
								{t("form.submit")}
							</Button>
						)}
					</form.Subscribe>
				</form.Form>
			</form.AppForm>
			<Button
				fullWidth
				isDisabled={loginMutation.isPending}
				onPress={() => setReset({})}
			>
				{t("forgotPassword.button")}
			</Button>
			<ResetPasswordModal
				isModalOpen={Boolean(reset)}
				requiredFor={reset?.requiredFor}
				onClose={() => setReset(undefined)}
			/>
		</>
	);
};
