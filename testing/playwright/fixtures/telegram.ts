import { mergeTests } from "@playwright/test";

import { consoleFixtures } from "./console";
import { pageFixtures } from "./page";

const test = mergeTests(pageFixtures, consoleFixtures);

type TelegramFixtures = {
	injectTelegramInitData: (initData?: string) => Promise<void>;
};

const DEFAULT_TEST_INIT_DATA = "auth_date=1&user=%7B%7D&hash=test";

export const telegramFixtures = test.extend<TelegramFixtures>({
	injectTelegramInitData: ({ page }, use) =>
		use(async (initData = DEFAULT_TEST_INIT_DATA) => {
			// The real script overwrites `window.Telegram.WebApp` once it loads
			// (based on a real bridge that doesn't exist here), so it's replaced
			// with a no-op response for the injected stub below to stick. A
			// no-op (rather than an aborted request) avoids a load-failure
			// console error tripping the no-console-noise check.
			await page.route("https://telegram.org/js/telegram-web-app.js", (route) =>
				route.fulfill({ contentType: "application/javascript", body: "" }),
			);
			await page.addInitScript<[string]>(
				([data]) => {
					const user = new URLSearchParams(data).get("user");
					Object.assign(window, {
						Telegram: {
							WebApp: {
								initData: data,
								initDataUnsafe: {
									user: user ? (JSON.parse(user) as unknown) : undefined,
								},
							},
						},
					});
				},
				[initData],
			);
		}),
});
