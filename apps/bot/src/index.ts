import type { AbortSignal as GrammyAbortSignal } from "@grammyjs/stream/out/shim.node";
import { InlineKeyboard } from "grammy";

import { BOT_AUTH_HEADER } from "~web/utils/server/bot";
import { getServerTrpcClient } from "~web/utils/trpc";

import { env } from "./env";
import { getI18n } from "./i18n";
import { llmReply } from "./llm";
import { logger } from "./logger";
import { createThreadManager } from "./persistence";
import { getRunner } from "./runner";

const botTrpcClient = getServerTrpcClient({
	url: env.API_BASE_URL ?? env.WEB_BASE_URL,
	source: "bot",
	headers: {
		[BOT_AUTH_HEADER]: env.BOT_AUTH_TOKEN,
	},
});

const threadManager = createThreadManager();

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

bot.command("new", async (ctx) => {
	const i18n = getI18n(ctx.from.language_code);
	threadManager.clearThread(ctx.chat.id);
	await ctx.reply(i18n.newChat);
});

bot.on("message:text", async (ctx) => {
	const i18n = getI18n(ctx.from.language_code);
	const link = await botTrpcClient.bot.getAuthorization.query({
		botType: "telegram",
		botIdentification: String(ctx.from.id),
	});
	if (!link) {
		threadManager.clearThread(ctx.chat.id);
		await ctx.reply(i18n.authorization.warning);
		return;
	}

	const abortController = new AbortController();
	const thread = threadManager.getThread(ctx.chat.id, link.userId);
	await llmReply(
		{
			threadId: thread.id,
			content: ctx.message.text,
		},
		{
			toolContext: { link },
			showTyping: async () => {
				await ctx.replyWithChatAction("typing");
				const typingInteral = setInterval(() => {
					// Refreshing "typing.." action because it naturally lasts only 5 seconds
					void ctx.replyWithChatAction("typing").catch(() => undefined);
				}, 4000);
				return () => clearInterval(typingInteral);
			},
			replyWithDraft: async (iterable) => {
				await ctx.replyWithMarkdownStream(
					iterable,
					undefined,
					undefined,
					undefined,
					abortController.signal as GrammyAbortSignal,
				);
			},
			middlewares: [thread.middleware],
		},
		{
			abortController,
			i18n,
		},
	);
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
