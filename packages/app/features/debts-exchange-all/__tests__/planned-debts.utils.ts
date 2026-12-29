import type { Locator } from "@playwright/test";
import { TRPCError } from "@trpc/server";

import type { PeerId } from "~db/ids";
import { fixedTime } from "~tests/frontend/consts";

import { test as originalTest } from "./utils";

export const exchangeError = "Could not convert GBP";

export const test = originalTest.extend<{
	openExchangeForRetry: (failedCurrency?: string) => Promise<PeerId>;
	retryButton: Locator;
}>({
	retryButton: ({ page }, use) =>
		use(page.getByRole("button", { name: "Retry failed debts" })),
	openExchangeForRetry: ({ api, page, mockBase }, use) =>
		use(async (failedCurrency = "GBP") => {
			const { debtPeer } = await mockBase();
			api.mockFirst("debts.getAllPeer", {
				items: [
					{ currencyCode: "EUR", sum: 2000n },
					{ currencyCode: "GBP", sum: 1200n },
					{ currencyCode: "USD", sum: 500n },
				],
			});
			api.mockFirst("currency.rates", { EUR: 2, GBP: 3 });
			api.mockFirst("debts.getByPeerPaged", { items: [], count: 0, cursor: 0 });
			let failed = false;
			let added = 0;
			api.mockFirst("debts.add", ({ input }) => {
				if (input.currencyCode === failedCurrency && !failed) {
					failed = true;
					throw new TRPCError({
						code: "FORBIDDEN",
						message: `Could not convert ${failedCurrency}`,
					});
				}
				added += 1;
				return {
					id: `exchange-debt-${added}`,
					updatedAt: fixedTime,
					reverseAccepted: false,
				};
			});
			await page.navigate({
				to: "/debts/peer/$id/exchange/all",
				params: { id: debtPeer.id },
				search: { from: "USD" },
			});
			return debtPeer.id;
		}),
});
