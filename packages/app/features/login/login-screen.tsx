import React from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { PageHeader } from "~app/components/page-header";
import { NavigationContext } from "~app/contexts/navigation-context";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useBotData } from "~app/hooks/use-bot-data";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useAppForm } from "~app/utils/forms";
import { noBatchContext, useTRPC } from "~app/utils/trpc";
import { emailSchema, passwordSchema } from "~app/utils/validation";
import { Button } from "~components/button";
import { Card } from "~components/card";
import { Input } from "~components/input";
import { Text } from "~components/text";
import { options as authLoginOptions } from "~mutations/auth/login";

import { ResetPasswordModal } from "./reset-password-modal";

const formSchema = z.object({ email: emailSchema, password: passwordSchema });
type Form = z.infer<typeof formSchema>;

export const LoginScreen = () => {
	const { useNavigate, useSearchParams, usePush } =
		React.use(NavigationContext);
	const { bot, redirect: redirectUrl } = useSearchParams("__root__");
	const { t } = useTranslation("login");
	const trpc = useTRPC();
	const navigate = useNavigate();
	const push = usePush();
	const queryClient = useQueryClient();
	const botData = useBotData();

	const [modalOpen, { switchValue: switchModalOpen, setTrue: openModal }] =
		useBooleanState();

	const loginMutation = useMutation(
		trpc.auth.login.mutationOptions(
			useTrpcMutationOptions(authLoginOptions, {
				onSuccess: () => {
					if (bot) {
						navigate({ to: "/bot-status" });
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
			{botData ? (
				<Card className="bg-primary-50">
					<Text>{t(`botAlert.${botData.type}`)}</Text>
				</Card>
			) : null}
			<form.AppForm>
				<form.Form className="flex flex-col gap-4">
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
								className="mt-4"
								color="primary"
								fullWidth
								isDisabled={!canSubmit || loginMutation.isPending}
								isLoading={loginMutation.isPending}
								type="submit"
							>
								{t("form.submit")}
							</Button>
						)}
					</form.Subscribe>
				</form.Form>
			</form.AppForm>
			<Button
				color="primary"
				fullWidth
				isDisabled={loginMutation.isPending}
				onPress={openModal}
			>
				{t("forgotPassword.button")}
			</Button>
			<ResetPasswordModal
				isModalOpen={modalOpen}
				switchModalOpen={switchModalOpen}
			/>
		</>
	);
};
