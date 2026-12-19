import type { z } from "zod";

import type { env } from "~web/utils/env";

export const getTestEnv = (suite: "backend" | "frontend") =>
	({
		BACKEND_TESTING: String(suite === "backend"),
		FRONTEND_TESTING: String(suite === "frontend"),
		IS_BOT_RUNTIME: "false",
		DATABASE_URL: "postgresql://test:test@postgres.test/receipts",
		CACHE_DATABASE_URL: "redis://redis.test",
		ERA_API_KEY: "test-key",
		EMAIL_SERVICE_ACTIVE: "false",
		S3_ENDPOINT: "https://fake-endpoint.org",
		S3_BUCKET: "test-bucket",
		S3_REGION: "us-east-1",
		S3_ACCESS_KEY_ID: "test-key",
		S3_SECRET_KEY: "test-secret",
		BOT_AUTH_TOKEN: "test-token",
		BOT_SERVER_URL: "https://bot.test/events",
		TELEGRAM_BOT_TOKEN: "test-token",
	}) satisfies z.output<typeof env>;
