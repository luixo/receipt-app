import path from "node:path";
import { defineConfig } from "vitest/config";

const vitestRoot = path.resolve(import.meta.dirname, "testing/vitest");

export default defineConfig({
	resolve: {
		tsconfigPaths: true,
	},
	test: {
		globalSetup: path.resolve(vitestRoot, "./global.setup.ts"),
		coverage: {
			enabled: true,
			skipFull: true,
			thresholds: {
				"100": true,
			},
			reporter: ["text", "html", "lcov", "json-summary", "json"],
			include: ["apps/web/src/**/*.{ts,tsx}", "packages/db/src/**/*.{ts,tsx}"],
			exclude: [
				"apps/web/src/providers/**/*",
				"apps/web/src/hooks/**/*",
				"apps/web/src/entry/**/*",
				"apps/web/src/pages/**/*",
				"**/__tests__/**/*",
				"**/*.typecheck.ts",
				"apps/web/src/utils/navigation.ts",
				"apps/web/src/utils/request.ts",
				"apps/web/src/utils/sentry.ts",
				"apps/web/src/utils/ssr.tsx",
				"apps/web/src/utils/store.ts",
				"apps/web/src/utils/storage.ts",
				"apps/web/src/utils/i18n.ts",
			],
			allowExternal: true,
			reportsDirectory: path.resolve(vitestRoot, "./coverage"),
		},
		projects: ["apps/*/vitest.config.ts", "packages/*/vitest.config.ts"],
		pool: "vmThreads",
		env: {
			S3_ENDPOINT: "https://fake-endpoint.org",
			S3_BUCKET: "test-bucket",
			BOT_AUTH_TOKEN: "test-token",
			BOT_SERVER_URL: "https://bot.test/events",
			TELEGRAM_BOT_TOKEN: "test-token",
			INFERENCE_USAGE_LIMIT_USD: "1.23456",
			// This regulates timezone with which expected dates are creates in tests
			TZ: "UTC",
		},
		watch: false,
		retry: process.env.CI ? 2 : 0,
	},
});
