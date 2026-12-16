import type { Locator } from "@playwright/test";
import { TRPCError } from "@trpc/server";

import type { PeerId } from "~db/ids";

import { test as originalTest } from "./utils";

export const transferError = "Could not debit source peer";

export const test = originalTest.extend<{
	openTransferForRetry: () => Promise<{ from: PeerId; to: PeerId }>;
	retryButton: Locator;
}>({
	openTransferForRetry: (
		{ api, mockBase, openDebtsTransferScreen, amountInput },
		use,
	) =>
		use(async () => {
			const { fromPeer, toPeer } = await mockBase();
			api.mockFirst("debts.getAllPeer", {
				items: [{ currencyCode: "EUR", sum: 25 }],
			});
			api.mockFirst("debts.addGroup", ({ calls }) => {
				if (calls === 0) {
					throw new TRPCError({ code: "FORBIDDEN", message: transferError });
				}
			});
			await openDebtsTransferScreen({
				fromPeerId: fromPeer.id,
				toPeerId: toPeer.id,
			});
			await amountInput("EUR").fill("10");
			await amountInput("EUR").press("Tab");
			return { to: toPeer.id, from: fromPeer.id };
		}),
	retryButton: ({ transferForm }, use) =>
		use(transferForm.getByRole("button", { name: transferError })),
});
