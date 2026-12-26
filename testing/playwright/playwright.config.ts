import "~utils/temporal-polyfill";
import type { Project } from "@playwright/test";
import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { entries } from "remeda";

import {
	coverageDir,
	coverageEnabled,
	localSettings,
	serverName,
	serverSettings,
	urlSettings,
} from "~tests/frontend/consts";
import { onlyOn, skip } from "~tests/frontend/tags";
import { getTestEnv } from "~tests/utils/env";

// Both the test workers and the web server inherit this environment.
Object.assign(process.env, getTestEnv("frontend"));

// Playwright matches grepInvert against the full title, including space-separated tags.
const tagPattern = ({ tag }: { tag: string }) =>
	new RegExp(` ${RegExp.escape(tag)}(?= |$)`);

const excludedTags = (...screens: (keyof typeof onlyOn)[]) => [
	tagPattern(skip.prefetchedLoading),
	...entries(onlyOn)
		.filter(([size]) => !screens.includes(size))
		.map(([, details]) => tagPattern(details)),
];

const visualProjectsMatch = /.*\.visual\.spec\.ts/;
const visualProjects: Project[] = [
	{
		name: "1440-chrome",
		grepInvert: excludedTags("biggest"),
		use: {
			...devices["Desktop Chrome"],
			viewport: { width: 1440, height: 1000 },
		},
		testMatch: visualProjectsMatch,
	},

	{
		name: "1280-firefox",
		use: {
			...devices["Desktop Firefox"],
			viewport: { width: 1280, height: 800 },
		},
		testMatch: visualProjectsMatch,
	},

	{
		name: "834-webkit",
		use: {
			...devices["Desktop Safari"],
			viewport: { width: 834, height: 600 },
		},
		testMatch: visualProjectsMatch,
	},

	/* Test against mobile viewports. */
	{
		name: "600-chrome",
		grepInvert: excludedTags("middle", "mobile"),
		use: {
			...devices["Pixel 5"],
			viewport: { width: 600, height: 900 },
		},
		testMatch: visualProjectsMatch,
	},
	{
		name: "320-safari",
		grepInvert: excludedTags("smallest", "mobile"),
		use: {
			...devices["iPhone 12"],
			viewport: { width: 320, height: 500 },
			// @see https://github.com/microsoft/playwright/issues/11812#issuecomment-1462829766
			isMobile: false,
		},
		testMatch: visualProjectsMatch,
	},
];

const functionalProject: Project = {
	name: "functional",
	use: devices["Desktop Chrome"],
	testMatch: /.*(?<!visual|utils|lighthouse)\.spec\.ts/,
};

const lighthouseProject: Project = {
	name: "lighthouse",
	timeout: 60_000,
	use: devices["Desktop Chrome"],
	testMatch: /.*\.lighthouse\.spec\.ts/,
};

const localDir = import.meta.dirname;
const rootDir = path.join(localDir, "../..");

export default defineConfig({
	testDir: rootDir,
	testMatch: /.*\.spec\.ts/,
	grepInvert: excludedTags(),
	respectGitIgnore: true,
	/* Run tests in files in parallel */
	fullyParallel: true,
	/* Fail the build on CI if you accidentally left test.only in the source code. */
	forbidOnly: Boolean(process.env.CI),
	// We're not brave enough to believe we don't have flaky tests
	failOnFlakyTests: !process.env.CI,
	/* Retry on CI only */
	retries: process.env.CI ? 2 : 0,
	/* Opt out of parallel tests on CI. */
	workers: process.env.CI ? 1 : undefined,
	/* Reporter to use. See https://playwright.dev/docs/test-reporters */
	reporter: [
		...(process.env.CI
			? ([["blob"], ["dot"], ["github"]] as const)
			: ([["html", { open: "never" }], ["list"]] as const)),
		["./server-reporter.ts"],
		["./shard-reporter.ts"],
	],
	/* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
	use: {
		/* Base URL to use in actions like `await page.goto('/')`. */
		baseURL: urlSettings.baseUrl,

		/* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
		trace: { mode: "on-first-retry", screenshots: true },
		video: "on-first-retry",

		timezoneId: localSettings.timezone,
		locale: localSettings.locale,
		reducedMotion: "reduce",
	},
	projects: [...visualProjects, functionalProject, lighthouseProject],
	snapshotPathTemplate:
		"../../{testFileDir}/{testFileName}-snapshots/{arg}-{projectName}{ext}",
	/* Run your local dev server before starting the tests */
	webServer: {
		// Node writes NODE_V8_COVERAGE data; Bun does not support this format.
		command: coverageEnabled ? "bun run web:start:node" : "bun run web:start",
		cwd: rootDir,
		reuseExistingServer: !(process.env.CI || process.env.PW_SERVER),
		url: `${urlSettings.baseUrl}api/ping`,
		env: {
			// Playwright forces color by default, which makes Node warn on hosts with NO_COLOR.
			...(process.env.NO_COLOR ? { FORCE_COLOR: "0" } : {}),
			// Timezone and locale on server
			TZ: serverSettings.timezone,
			LC_ALL: serverSettings.locale,
			PORT: urlSettings.port.toString(),
			...(coverageEnabled
				? { NODE_V8_COVERAGE: path.join(coverageDir, "raw/server") }
				: {}),
		},
		name: serverName,
	},
	globalSetup: [
		path.resolve(localDir, "./global/browsers.ts"),
		path.resolve(localDir, "./global/setup.ts"),
	],
});
