import type React from "react";

import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { EmptyCard } from "~app/components/empty-card";
import { ErrorMessage } from "~app/components/error-message";
import { PageHeader } from "~app/components/page-header";
import type { BotData } from "~app/hooks/use-bot-data";
import { getBotAuth, useBotData } from "~app/hooks/use-bot-data";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { Spinner } from "~components/spinner";
import { Text } from "~components/text";
import { options as sessionsLinkBotOptions } from "~mutations/sessions/link-bot";

type Props = { botData: BotData };

const BotLink: React.FC<Props> = ({ botData }) => {
	const { t } = useTranslation("bot");
	const trpc = useTRPC();
	const linkBotMutation = useMutation(
		trpc.auth.linkBot.mutationOptions(
			useTrpcMutationOptions(sessionsLinkBotOptions),
		),
	);
	const linkBot = () =>
		linkBotMutation.mutate({ botAuth: getBotAuth(botData) });
	switch (linkBotMutation.status) {
		case "pending":
			return <Spinner size="lg" />;
		case "error":
			return (
				<ErrorMessage
					message={linkBotMutation.error.message}
					button={{
						text: t("retryButton"),
						onPress: linkBot,
					}}
				/>
			);
		case "idle":
			return (
				<Button variant="primary" onPress={linkBot}>
					{t("linkButton")}
				</Button>
			);
		case "success":
			return (
				<>
					<Text variant="h4">{t("success.header")}</Text>
					<Button onPress={() => botData.app.close()} variant="primary">
						{t("success.done")}
					</Button>
				</>
			);
	}
};

export const BotScreen = () => {
	const { t } = useTranslation("bot");
	const trpc = useTRPC();
	const { data: botLinks } = useSuspenseQuery(
		trpc.auth.getBotLink.queryOptions(),
	);
	const botData = useBotData();
	const user = botData?.app.initDataUnsafe.user;
	if (!botData || !user) {
		return (
			<EmptyCard title={t("error.title")}>
				<Text variant="h3" className="text-center">
					{t("error.description")}
				</Text>
			</EmptyCard>
		);
	}
	if (
		botLinks.some(
			(link) =>
				// oxlint-disable-next-line typescript/no-unnecessary-condition
				link.botType === botData.type &&
				link.botIdentification === String(user.id),
		)
	) {
		return (
			<EmptyCard title={t("success.header")}>
				<Text variant="h3" className="text-center">
					{t("success.closeWindow")}
				</Text>
			</EmptyCard>
		);
	}
	return (
		<>
			<PageHeader>{t("header")}</PageHeader>
			<BotLink botData={botData} />
		</>
	);
};
