import type React from "react";

import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTRPC } from "~app/utils/trpc";
import { Alert } from "~components/alert";
import { Button } from "~components/button";
import { options as userResendEmailOptions } from "~mutations/user/resend-email";

type Props = {
	onResend: () => void;
	isPending?: boolean;
	sentTo?: string;
};

export const EmailVerificationAlert: React.FC<Props> = ({
	onResend,
	isPending,
	sentTo,
}) => {
	const { t } = useTranslation();
	return (
		<Alert
			status={sentTo ? "success" : "warning"}
			title={
				sentTo
					? t("components.emailVerification.success", { email: sentTo })
					: t("components.emailVerification.header")
			}
			description={t("components.emailVerification.text")}
			testID="email-verification-card"
		>
			{sentTo ? null : (
				<Button
					className="mt-2 self-start"
					onPress={onResend}
					isPending={isPending}
					isDisabled={isPending}
				>
					{t("components.emailVerification.resendButton")}
				</Button>
			)}
		</Alert>
	);
};

export const EmailVerificationCard = suspendedFallback(
	() => {
		const trpc = useTRPC();
		const { data: user } = useSuspenseQuery(trpc.user.get.queryOptions());
		const resendEmailMutation = useMutation(
			trpc.user.resendEmail.mutationOptions(
				useTrpcMutationOptions(userResendEmailOptions),
			),
		);
		if (user.user.verified) {
			return null;
		}
		return (
			<EmailVerificationAlert
				onResend={() => resendEmailMutation.mutate()}
				isPending={resendEmailMutation.isPending}
				sentTo={resendEmailMutation.data?.email}
			/>
		);
	},
	() => null,
);
