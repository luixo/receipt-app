import type { AbortSignal as GrammyAbortSignal } from "@grammyjs/stream/out/shim.node";
import type { FilterQuery } from "grammy";
import type { MenuButton } from "grammy/types";

import { BOT_AUTH_HEADER } from "~web/utils/server/bot";
import { getServerTrpcClient } from "~web/utils/trpc";

import { getMessageContent } from "./content";
import { env } from "./env";
import { getI18n } from "./i18n";
import { llmReply } from "./llm";
import { logger } from "./logger";
import { createThreadManager } from "./persistence";
import { getRunner } from "./runner";
import { createUsageTracker } from "./usage";

const botTrpcClient = getServerTrpcClient({
	url: env.API_BASE_URL ?? env.WEB_BASE_URL,
	source: "bot",
	headers: {
		[BOT_AUTH_HEADER]: env.BOT_AUTH_TOKEN,
	},
});

const threadManager = createThreadManager();

const usageTracker = createUsageTracker(botTrpcClient.bot);
const { bot, generalBot, run } = getRunner({
	onStop: () => usageTracker.flush(),
});

const getAuthorization = (telegramUserId: number) =>
	botTrpcClient.bot.getAuthorization.query({
		botType: "telegram",
		botIdentification: String(telegramUserId),
	});

const getAuthorizeMenuButton = (text: string): MenuButton => ({
	type: "web_app",
	text,
	web_app: { url: `${env.WEB_BASE_URL}/login?bot=telegram` },
});

bot.command("start", async (ctx) => {
	const i18n = getI18n(ctx.from.language_code);
	const link = await getAuthorization(ctx.from.id);
	await ctx.api.setChatMenuButton({
		chat_id: ctx.chat.id,
		menu_button: link
			? { type: "commands" }
			: getAuthorizeMenuButton(i18n.authorization.button),
	});
});

bot.command("new", async (ctx) => {
	const i18n = getI18n(ctx.from.language_code);
	threadManager.clearThread(ctx.chat.id);
	await ctx.reply(i18n.newChat);
});

const supportedMessages = [
	"message:text",
	"message:rich_message",
	"message:photo",
	"message:document",
	"message:voice",
] satisfies FilterQuery[];

bot.on(supportedMessages, async (ctx) => {
	const i18n = getI18n(ctx.from.language_code);
	const getFile = async (fileId: string) => {
		const response = await ctx.api.getFile(fileId);
		return { path: response.file_path, size: response.file_size };
	};

	const link = await getAuthorization(ctx.from.id);
	if (!link) {
		threadManager.clearThread(ctx.chat.id);
		await ctx.api.setChatMenuButton({
			chat_id: ctx.chat.id,
			menu_button: getAuthorizeMenuButton(i18n.authorization.button),
		});
		await ctx.reply(i18n.authorization.warning);
		return;
	}

	const abortController = new AbortController();
	const thread = threadManager.getThread(ctx.chat.id, link.userId);
	const usage = await usageTracker.get(link.userId);
	const content = await getMessageContent(ctx.message, {
		getFile,
		abortController,
		usage,
	});
	if (usage.exhausted) {
		await ctx.reply(i18n.chat.allowanceOut);
		return;
	}
	if (content === undefined) {
		await ctx.reply(i18n.chat.unsupportedAttachment);
		return;
	}
	await llmReply(
		{
			threadId: thread.id,
			content,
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
			middlewares: [usage.middleware, thread.middleware],
		},
		{
			abortController,
			i18n,
			usage,
		},
	);
});

generalBot.catch(async ({ ctx, error: botError }) => {
	const i18n = getI18n(ctx.from?.language_code);
	logger.error("Telegram bot error", { error: botError });
	try {
		await ctx.reply(i18n.error.somethingWentWrong);
	} catch (error) {
		logger.error("Failed to send error message", { error });
	}
});

await run();
