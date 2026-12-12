import React from "react";

import { NavigationContext } from "~app/contexts/navigation-context";
import { getTelegramApp } from "~app/utils/telegram";
import type { BotAuth } from "~web/handlers/auth/utils";

export type BotData = {
	type: "telegram";
	// oxlint-disable-next-line no-restricted-globals
	app: (typeof window)["Telegram"]["WebApp"];
};
export const useBotData = () => {
	const { useSearchParams } = React.use(NavigationContext);
	const { bot } = useSearchParams("__root__");
	// `undefined` on both the server and the initial client render (`window` isn't available during SSR)
	// Populated from the effect below once mounted, to avoid a hydration mismatch.
	const [botData, setBotData] = React.useState<BotData | undefined>();
	React.useEffect(() => {
		switch (bot) {
			case "telegram": {
				const app = getTelegramApp();
				if (!app) {
					return;
				}
				// oxlint-disable-next-line react/set-state-in-effect
				setBotData({ type: "telegram", app });
				break;
			}
			case undefined:
		}
	}, [bot]);
	return botData;
};

export const getBotAuth = (data: BotData): BotAuth => {
	switch (data.type) {
		// oxlint-disable-next-line typescript/no-unnecessary-condition
		case "telegram":
			return { type: "telegram", data: data.app.initData };
	}
};
