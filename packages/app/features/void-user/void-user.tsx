import React from "react";

import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { ErrorMessage } from "~app/components/error-message";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { ButtonLink } from "~components/link";
import { Text } from "~components/text";
import { View } from "~components/view";
import { options as authVoidUserOptions } from "~mutations/auth/void-user";

type Props = {
	token: string;
};

export const VoidUser: React.FC<Props> = ({ token }) => {
	const { t } = useTranslation("void-user");
	const trpc = useTRPC();
	const voidMutation = useMutation(
		trpc.auth.voidUser.mutationOptions(
			useTrpcMutationOptions(authVoidUserOptions),
		),
	);
	const voidUser = React.useCallback(
		() => voidMutation.mutate({ token }),
		[voidMutation, token],
	);
	if (voidMutation.status === "success") {
		return (
			<>
				<Text variant="h3">{voidMutation.data.email}</Text>
				<Text variant="h4" className="text-success">
					{t("success.message")}
				</Text>
				<ButtonLink variant="primary" to="/login">
					{t("success.toLogin")}
				</ButtonLink>
			</>
		);
	}
	const { isPending } = voidMutation;
	return (
		<>
			<Text variant="h3">{t("confirmation.question")}</Text>
			<View className="flex-row gap-2">
				<Button
					className="flex-1"
					onPress={voidUser}
					isDisabled={isPending}
					isLoading={isPending}
					variant="danger"
					type="submit"
				>
					{t("confirmation.yes")}
				</Button>
				<ButtonLink
					className="flex-1"
					to="/login"
					variant="primary"
					isDisabled={isPending}
				>
					{t("confirmation.no")}
				</ButtonLink>
			</View>
			{voidMutation.status === "error" ? (
				<ErrorMessage message={voidMutation.error.message} />
			) : null}
		</>
	);
};
