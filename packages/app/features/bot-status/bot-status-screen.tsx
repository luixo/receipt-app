import React from "react";

import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { EmptyCard } from "~app/components/empty-card";
import { ErrorMessage } from "~app/components/error-message";
import { PageHeader } from "~app/components/page-header";
import type { BotData } from "~app/hooks/use-bot-data";
import { getBotAuth, useBotData } from "~app/hooks/use-bot-data";
import { useTrpcMutationOptions } from "~app/hooks/use-trpc-mutation-options";
import type { TRPCMutationResult } from "~app/trpc";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { Spinner } from "~components/spinner";
import { Text } from "~components/text";
import { options as sessionsLinkBotOptions } from "~mutations/sessions/link-bot";

const BotLink: React.FC<{
	linkBotMutation: TRPCMutationResult<"auth.linkBot">;
	botData: BotData;
}> = ({ linkBotMutation, botData }) => {
	const { t } = useTranslation("bot");
	switch (linkBotMutation.status) {
		case "pending":
			return <Spinner size="lg" />;
		case "error":
			return (
				<ErrorMessage
					message={linkBotMutation.error.message}
					button={{
						text: t("retryButton"),
						onPress: () =>
							linkBotMutation.mutate({ botAuth: getBotAuth(botData) }),
					}}
				/>
			);
		case "idle":
			return null;
		case "success":
			return (
				<>
					<Text variant="h4">{t("success.header")}</Text>
					<Button onPress={() => botData.app.close()} color="primary">
						{t("success.done")}
					</Button>
				</>
			);
	}
};

const BotLinking = ({ botData }: { botData: BotData }) => {
	const { t } = useTranslation("bot");
	const trpc = useTRPC();
	const linkBotMutation = useMutation(
		trpc.auth.linkBot.mutationOptions(
			useTrpcMutationOptions(sessionsLinkBotOptions),
		),
	);
	const linkBot = React.useCallback(() => {
		if (linkBotMutation.status !== "idle") {
			return;
		}
		linkBotMutation.mutate({ botAuth: getBotAuth(botData) });
	}, [botData, linkBotMutation]);
	React.useEffect(linkBot, [linkBot]);

	return (
		<>
			<PageHeader>{t("header")}</PageHeader>
			<BotLink linkBotMutation={linkBotMutation} botData={botData} />
		</>
	);
};

export const BotStatusScreen = () => {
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
				// Only Telegram is supported today, but the key includes the bot type.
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
	return <BotLinking botData={botData} />;
};
