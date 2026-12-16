import { TRPCError } from "@trpc/server";

import type { PeerId } from "~db/ids";

import { test as originalTest } from "./utils";

export const exchangeError = "Could not convert GBP";

export const test = originalTest.extend<{
	openExchangeForRetry: () => Promise<PeerId>;
}>({
	openExchangeForRetry: ({ api, page, mockBase }, use) =>
		use(async () => {
			const { debtPeer } = await mockBase();
			api.mockFirst("debts.getAllPeer", {
				items: [
					{ currencyCode: "EUR", sum: 20 },
					{ currencyCode: "GBP", sum: 12 },
					{ currencyCode: "USD", sum: 5 },
				],
			});
			api.mockFirst("currency.rates", { EUR: 2, GBP: 3 });
			api.mockFirst("debts.getByPeerPaged", { items: [], count: 0, cursor: 0 });
			api.mockFirst("debts.addGroup", ({ calls }) => {
				if (calls === 0) {
					throw new TRPCError({ code: "FORBIDDEN", message: exchangeError });
				}
			});
			await page.navigate({
				to: "/debts/peer/$id/exchange/all",
				params: { id: debtPeer.id },
				search: { from: "USD" },
			});
			return debtPeer.id;
		}),
});
