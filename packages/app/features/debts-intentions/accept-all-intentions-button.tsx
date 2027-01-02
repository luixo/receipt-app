import React from "react";

import { skipToken, useIsMutating, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useNavigate } from "~app/hooks/navigation";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { DebtIntention } from "~app/trpc-types";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { options as acceptDebtIntentionOptions } from "~mutations/debt-intentions/accept";

type Props = {
	intentions: DebtIntention[];
} & React.ComponentProps<typeof Button>;

export const AcceptAllIntentionsButton: React.FC<Props> = ({
	intentions,
	...props
}) => {
	const { t } = useTranslation("debts");
	const trpc = useTRPC();
	const navigate = useNavigate();
	const accepting = useIsMutating({
		mutationKey: trpc.debtIntentions.accept.mutationKey(),
	});

	const byId = new Map(
		intentions.map((intention) => [intention.id, intention]),
	);
	const { mutateAsync } = useMutation(
		trpc.debtIntentions.accept.mutationOptions(
			useTrpcMutationOptions(acceptDebtIntentionOptions, {
				context: ({ id }) => {
					const intention = byId.get(id);
					return intention ? { intention } : skipToken;
				},
			}),
		),
	);
	const acceptAllIntentions = React.useCallback(async () => {
		try {
			await Promise.all(intentions.map(({ id }) => mutateAsync({ id })));
			navigate({ to: "/debts" });
		} catch {
			/* empty */
		}
	}, [mutateAsync, intentions, navigate]);

	return (
		<Button
			isDisabled={accepting !== 0}
			onPress={() => {
				void acceptAllIntentions();
			}}
			{...props}
		>
			{t("intentions.acceptAllButton")}
		</Button>
	);
};
