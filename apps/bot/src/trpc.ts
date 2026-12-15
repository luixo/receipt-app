import { BOT_AUTH_HEADER } from "~web/utils/server/bot";
import { getServerTrpcClient } from "~web/utils/trpc";

import { env } from "./env";

export const botTrpcClient = getServerTrpcClient({
	url: env.API_BASE_URL ?? env.WEB_BASE_URL,
	source: "bot",
	headers: {
		[BOT_AUTH_HEADER]: env.BOT_AUTH_TOKEN,
	},
});
