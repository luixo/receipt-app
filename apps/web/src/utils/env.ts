import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
	server: {
		DATABASE_URL: z.url(),
		CACHE_DATABASE_URL: z.url(),
		TRUST_PROXY: z.stringbool().default(false),
		ERA_API_KEY: z.string(),
		EMAIL_SERVICE_ACTIVE: z.stringbool().default(false),
		BACKEND_TESTING: z.stringbool().default(false),
		FRONTEND_TESTING: z.stringbool().default(false),
		COVERAGE: z.stringbool().default(false),
		BASE_URL: z.url().optional(),
		MAILER_SENDER: z.string().optional(),
		MAILER_TOKEN: z.string().optional(),
		MAILPIT_URL: z.url({ protocol: /^https?$/ }).optional(),
		S3_BUCKET: z.string(),
		S3_ENDPOINT: z.url(),
		S3_REGION: z.string(),
		S3_ACCESS_KEY_ID: z.string(),
		S3_SECRET_KEY: z.string(),
		NODE_V8_COVERAGE: z.string().optional(),
		// Used to verify Telegram Mini App authorization data.
		TELEGRAM_BOT_TOKEN: z.string().optional(),
		// Shared token for requests between the web server and bot.
		BOT_AUTH_TOKEN: z.string(),
		BOT_SERVER_URL: z.url(),
		INFERENCE_USAGE_LIMIT_USD: z.coerce.number().default(1),
	},
	clientPrefix: "VITE_",
	client: {},
	/* oxlint-disable node/no-process-env */
	runtimeEnv: process.env,
	// The bot imports web handlers but validates its own environment.
	skipValidation: process.env.IS_BOT_RUNTIME === "true",
	/* oxlint-enable node/no-process-env */
});
