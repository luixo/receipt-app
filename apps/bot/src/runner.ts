import { autoRetry } from "@grammyjs/auto-retry";
import { run, sequentialize } from "@grammyjs/runner";
import { stream as grammyStream } from "@grammyjs/stream";
import type { StreamFlavor } from "@grammyjs/stream";
import { apiThrottler } from "@grammyjs/transformer-throttler";
import type { Context } from "grammy";
import { Bot } from "grammy";

import { wait } from "~utils/promise";
import { setupStopSignals } from "~utils/server/signals";

import { env } from "./env";
import { logger } from "./logger";

export const getRunner = ({ onStop }: { onStop?: () => Promise<void> }) => {
	const bot = new Bot<StreamFlavor<Context>>(env.TELEGRAM_BOT_TOKEN);
	const throttleDraft = apiThrottler({
		out: { maxConcurrent: 1, minTime: 1000 },
	});
	bot.api.config.use((prev, method, payload, signal) =>
		method === "sendRichMessageDraft"
			? throttleDraft(prev, method, payload, signal)
			: prev(method, payload, signal),
	);
	bot.api.config.use(
		autoRetry({
			maxRetryAttempts: 3,
			maxDelaySeconds: 30,
			rethrowHttpErrors: true,
			rethrowInternalServerErrors: true,
		}),
	);
	const privateBot = bot.use(grammyStream()).chatType("private");
	privateBot.use(sequentialize((ctx) => ctx.chat.id.toString()));

	return {
		generalBot: bot,
		bot: privateBot,
		run: async () => {
			await bot.init();
			const runner = run(bot, { sink: { concurrency: 20 } });
			logger.info("Telegram bot started");
			setupStopSignals(async () => {
				await runner.stop();
				while (runner.size() > 0) {
					await wait(30);
				}
				await onStop?.();
			});
			await runner.task();
		},
	};
};
