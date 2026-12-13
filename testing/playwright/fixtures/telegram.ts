import { mergeTests } from "@playwright/test";

import { consoleFixtures } from "./console";
import { pageFixtures } from "./page";

const test = mergeTests(pageFixtures, consoleFixtures);

type TelegramFixtures = {
	injectTelegramInitData: (initData?: string) => Promise<void>;
	telegramCloseCount: () => Promise<number>;
};

declare global {
	// oxlint-disable-next-line typescript/consistent-type-definitions
	interface Window {
		telegramCloseCount: number;
	}
}

const DEFAULT_TEST_INIT_DATA = new URLSearchParams({
	auth_date: "1",
	user: JSON.stringify({ id: 2 }),
	hash: "test",
}).toString();

export const telegramFixtures = test.extend<TelegramFixtures>({
	telegramCloseCount: ({ page }, use) =>
		use(() => page.evaluate(() => window.telegramCloseCount)),
	injectTelegramInitData: ({ page }, use) =>
		use(async (initData = DEFAULT_TEST_INIT_DATA) => {
			await page.route("https://telegram.org/js/telegram-web-app.js", (route) =>
				route.fulfill({ contentType: "application/javascript", body: "" }),
			);
			await page.addInitScript<[string]>(
				([data]) => {
					const user = new URLSearchParams(data).get("user");
					window.telegramCloseCount = 0;
					Object.assign(window, {
						Telegram: {
							WebApp: {
								close: () => {
									window.telegramCloseCount += 1;
								},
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
