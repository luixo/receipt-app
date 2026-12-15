import { createEnv } from "@t3-oss/env-core";
import type { OPENROUTER_CHAT_MODELS } from "@tanstack/ai-openrouter/model-meta";
import { z } from "zod";

export const env = createEnv({
	server: {
		// Needed to verify that we're in a bot to skip web env validation
		IS_BOT_RUNTIME: z.literal("true"),
		// Shared token for requests between the web server and bot.
		BOT_AUTH_TOKEN: z.string().min(1),
		BOT_SERVER_PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
		// Telegram token
		TELEGRAM_BOT_TOKEN: z.string(),
		CACHE_DATABASE_URL: z.url(),
		// Public HTTPS URL the /login?bot=<bot> Mini App page is reachable at.
		WEB_BASE_URL: z.url(),
		// Internal backend URL, defaults to the public web URL.
		API_BASE_URL: z.url().optional(),
		// Openrouter credentials
		OPENROUTER_API_KEY: z.string().nonempty(),
		// Chat inference model
		OPENROUTER_CHAT_MODEL: z
			.string()
			.transform((input) => input as (typeof OPENROUTER_CHAT_MODELS)[number]),
		// Transcription model
		OPENROUTER_TRANSCRIPTION_MODEL: z.string(),
	},
	// This is the only place it can be used
	/* oxlint-disable node/no-process-env */
	runtimeEnv: process.env,
	skipValidation: Boolean(process.env.TEST),
	/* oxlint-enable node/no-process-env */
});
