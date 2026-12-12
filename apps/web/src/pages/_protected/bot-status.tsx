import { createFileRoute } from "@tanstack/react-router";

import { BotStatusScreen } from "~app/features/bot-status/bot-status-screen";
import { getTitle } from "~web/utils/i18n";

export const Route = createFileRoute("/_protected/bot-status")({
	component: BotStatusScreen,
	head: ({ match }) => ({
		meta: [{ title: getTitle(match.context.i18nContext, "botStatus") }],
		scripts: [{ src: "https://telegram.org/js/telegram-web-app.js" }],
	}),
});
