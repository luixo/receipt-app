import { createFileRoute } from "@tanstack/react-router";

import { BotScreen } from "~app/features/bot/bot-screen";
import { getTitle } from "~web/utils/i18n";

export const Route = createFileRoute("/_protected/bot")({
	component: BotScreen,
	loader: async (ctx) => {
		await ctx.context.i18nContext.loadNamespaces("bot");
	},
	head: ({ match }) => ({
		meta: [{ title: getTitle(match.context.i18nContext, "bot") }],
		scripts: [{ src: "https://telegram.org/js/telegram-web-app.js" }],
	}),
});
