import { expect } from "@playwright/test";
import { styleText } from "node:util";
import { countBy, isNonNullish, map, pipe, unique } from "remeda";

import { serverFixtures as test } from "./server";

type IgnoredPattern = string | RegExp;
type IgnoredPatternState = {
	pattern: IgnoredPattern;
	used: boolean;
};

const DEV_ONLY_PATTERNS = [
	// SSR-injected initial data
	/Injected From Server/,
	// Vite debug data
	/\[vite\]/,
	// React DevTools info
	/React DevTools/,
	// Happens while running on dev
	/Refused to apply style from .* because its MIME type .* is not a supported stylesheet MIME type, and strict MIME checking is enabled./,
	// Happens while running on dev, fix later
	/React does not recognize the `%s` prop on a DOM element/,
];

const DEFAULT_IGNORED: IgnoredPattern[] = [
	// TODO: figure out the problem with preloaded resources
	/The resource .*? was preloaded using link preload but not used within a few seconds from the window's load event. Please make sure it wasn't preloaded for nothing./,
];

export const getIgnoredIndex = (
	patterns: IgnoredPatternState[],
	message: string,
) => {
	const trimmedMessage = message.trim();
	const ignoredIndex = patterns.findIndex(({ pattern: ignoredElement }) =>
		typeof ignoredElement === "string"
			? trimmedMessage.includes(ignoredElement)
			: ignoredElement.test(trimmedMessage),
	);
	return ignoredIndex;
};

const DEFAULT_CLIENT_IGNORED: IgnoredPatternState[] = [
	...DEFAULT_IGNORED,
	...(process.env.CI ? [] : DEV_ONLY_PATTERNS),
	// see https://github.com/adobe/react-spectrum/blob/fb1525eded030ad8ac8ad43d92b893d5a3256567/packages/dev/docs/pages/blog/building-a-button-part-1.mdx#L96
	"MouseEvent.mozInputSource is deprecated. Use PointerEvent.pointerType instead.",
	"Cannot record touch end without a touch start.",
	// TODO: find out what forms cause this and how to remove the warning
	// See https://github.com/luixo/receipt-app/commit/4c7597344d97d60c49f08f7261a73a9df57a056b
	"WARN: A component changed from uncontrolled to controlled.",
].map((pattern) => ({ pattern, used: false }));

const DEFAULT_SERVER_IGNORED = [
	...DEFAULT_IGNORED,
	...(process.env.CI ? [] : DEV_ONLY_PATTERNS),
].map((pattern) => ({ pattern, used: false }));

type ConsoleFixtures = {
	autoVerifyNoConsoleMessages: void;
	consoleManager: {
		ignore: (pattern: IgnoredPattern) => void;
		getIgnored: () => IgnoredPattern[];
	};
};

export const consoleFixtures = test.extend<ConsoleFixtures>({
	consoleManager: async ({}, use) => {
		const ignored: IgnoredPattern[] = [];
		await use({
			getIgnored: () => ignored,
			ignore: (pattern) => {
				ignored.push(pattern);
			},
		});
	},
	autoVerifyNoConsoleMessages: [
		async ({ page, consoleManager, serverClient }, use, testInfo) => {
			// Firefox emits hard-to-track errors and every test is already covered in other browser
			if (testInfo.project.use.defaultBrowserType === "firefox") {
				await use();
				return;
			}
			await use();
			const clientMessages = await page.consoleMessages();
			const serverMessages = await serverClient.getTestErrors.query({
				testId: testInfo.testId,
			});
			const messages = [
				...clientMessages.map((message) => ({
					kind: "client",
					type: message.type(),
					text: message.text(),
				})),
				...serverMessages.map((entry) => ({
					kind: "server",
					type: entry.type,
					text: entry.text,
				})),
			];
			const localIgnored = consoleManager.getIgnored().map((pattern) => ({
				pattern,
				used: false,
			}));
			const clientIgnored = [...localIgnored, ...DEFAULT_CLIENT_IGNORED];
			const serverIgnored = [...localIgnored, ...DEFAULT_SERVER_IGNORED];
			const unmatchedErrors = messages
				.map(({ kind, text, type }) => {
					const ignoredIndex = getIgnoredIndex(
						kind === "client" ? clientIgnored : serverIgnored,
						text,
					);
					if (ignoredIndex === -1) {
						return `${styleText("magenta", `[${kind}][${type}]`)} ${text}`;
					}
					// We might get an index in the default ignored array
					if (localIgnored[ignoredIndex]) {
						localIgnored[ignoredIndex].used = true;
					}
					return undefined;
				})
				.filter(isNonNullish);
			const counts = countBy(unmatchedErrors, (value) => value);
			const groupedUnmatchedErrors = pipe(
				unmatchedErrors,
				unique(),
				map((value) =>
					(counts[value] ?? 0) > 1 ? `(x${counts[value]}) ${value}` : value,
				),
			);
			expect.soft(groupedUnmatchedErrors).toStrictEqual([]);
			const unused = localIgnored
				.filter(({ used }) => !used)
				.map(({ pattern }) => pattern.toString());
			expect
				.soft(unused, {
					message: `There are unused console ignores:\n${unused.join("\n")}`,
				})
				.toStrictEqual([]);
		},
		{ auto: true },
	],
});
