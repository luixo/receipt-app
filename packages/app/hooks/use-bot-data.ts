import React from "react";

import { NavigationContext } from "~app/contexts/navigation-context";
import { getTelegramApp, subscribeTelegramApp } from "~app/utils/telegram";
import type { BotAuth } from "~web/handlers/auth/utils";

export type BotData = {
	type: "telegram";
	// oxlint-disable-next-line no-restricted-globals
	app: (typeof window)["Telegram"]["WebApp"];
};
export const useBotData = (): BotData | undefined => {
	const { useSearchParams } = React.use(NavigationContext);
	const { bot } = useSearchParams("__root__");
	const app = React.useSyncExternalStore(
		subscribeTelegramApp,
		getTelegramApp,
		() => undefined,
	);
	return bot && app ? { type: bot, app } : undefined;
};

export const getBotAuth = (data: BotData): BotAuth => {
	switch (data.type) {
		// oxlint-disable-next-line typescript/no-unnecessary-condition
		case "telegram":
			return { type: "telegram", data: data.app.initData };
	}
};
