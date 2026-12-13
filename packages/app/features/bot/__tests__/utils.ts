import type { Locator } from "@playwright/test";
import { TRPCError } from "@trpc/server";

import { test as originalTest } from "~tests/frontend/fixtures";

type Fixtures = {
	openBot: (options: {
		linkIds?: string[];
		injectedData?: string;
	}) => Promise<void>;
	linkButton: Locator;
	retryButton: Locator;
	closeButton: Locator;
};

export const linkError = "Invalid Telegram data.";
export const rejectLink = () => {
	throw new TRPCError({ code: "UNAUTHORIZED", message: linkError });
};

export const test = originalTest.extend<Fixtures>({
	openBot: ({ api, page, injectTelegramInitData }, use) =>
		use(async ({ linkIds = [], injectedData }) => {
			const { user } = await api.mockUtils.authPage();
			api.mockFirst(
				"auth.getBotLink",
				linkIds.map((botIdentification) => ({
					userId: user.id,
					botType: "telegram",
					botIdentification,
				})),
			);
			await injectTelegramInitData(injectedData);
			await page.navigate({ to: "/bot", search: { bot: "telegram" } });
		}),
	linkButton: ({ page }, use) =>
		use(page.getByRole("button", { name: "Link bot" })),
	retryButton: ({ page }, use) =>
		use(page.getByRole("button", { name: "Retry" })),
	closeButton: ({ page }, use) =>
		use(page.getByRole("button", { name: "Close page" })),
});
