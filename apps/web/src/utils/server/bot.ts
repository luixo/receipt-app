import type { BotLink } from "~db/types.gen";

export const BOT_AUTH_HEADER = "X-Bot-Auth";
export const BOT_TYPE_HEADER = "X-Bot-Type";
export const BOT_IDENTIFICATION_HEADER = "X-Bot-Identification";
export const BOT_LINK_USER_HEADER = "X-Bot-Link-User";

export const getBotLinkHeaders = (token: string, link: BotLink) => ({
	[BOT_AUTH_HEADER]: token,
	[BOT_TYPE_HEADER]: link.botType,
	[BOT_IDENTIFICATION_HEADER]: link.botIdentification,
	[BOT_LINK_USER_HEADER]: link.userId,
});
