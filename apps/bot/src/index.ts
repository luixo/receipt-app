import { InlineKeyboard } from "grammy";

import { env } from "./env";
import { getI18n } from "./i18n";
import { logger } from "./logger";
import { getRunner } from "./runner";

const { bot, generalBot } = getRunner();

bot.command("start", async (ctx) => {
	const i18n = getI18n(ctx.from.language_code);
	await ctx.reply(i18n.authorization.prompt, {
		reply_markup: new InlineKeyboard().webApp(
			i18n.authorization.button,
			`${env.WEB_BASE_URL}/login?bot=telegram`,
		),
	});
});

generalBot.catch(async ({ ctx, error: botError }) => {
	const i18n = getI18n(ctx.from?.language_code);
	logger.error("Telegram bot error:", botError);
	try {
		await ctx.reply(i18n.error.somethingWentWrong);
	} catch (error) {
		logger.error(`Failed to send error message`, error);
	}
});
