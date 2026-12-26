import { QueryClient } from "@tanstack/react-query";
import { createTRPCClient } from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { describe, expect, test } from "vitest";

import type { AppRouter } from "~app/trpc";
import { options } from "~mutations/debt-intentions/accept";

describe("Accepting debt intentions", () => {
	test("rolling back a currency change preserves other balance updates", async () => {
		const queryClient = new QueryClient();
		const trpc = createTRPCOptionsProxy<AppRouter>({
			queryClient,
			client: createTRPCClient<AppRouter>({ links: [] }),
		});
		const timestamp = Temporal.Now.plainDateISO();
		const intention = {
			id: "debt",
			peerId: "peer",
			timestamp,
			updatedAt: Temporal.Now.zonedDateTimeISO(),
			note: "",
			currencyCode: "EUR",
			amount: 1200n,
			current: { currencyCode: "USD", amount: 1000n, timestamp },
		};
		const keys = [
			trpc.debts.getAll.queryKey(),
			trpc.debts.getAllPeer.queryKey({ peerId: intention.peerId }),
		];
		for (const key of keys) {
			queryClient.setQueryData(key, {
				items: [{ currencyCode: "USD", sum: 1500n }],
			});
		}
		const mutation = await options.onMutate?.(
			{ queryClient, trpc },
			{ intention },
		)(
			{ id: intention.id },
			{ client: queryClient, meta: undefined, mutationKey: undefined },
		);
		for (const key of keys) {
			expect(queryClient.getQueryData(key)?.items).toStrictEqual([
				{ currencyCode: "USD", sum: 500n },
				{ currencyCode: "EUR", sum: 1200n },
			]);
			queryClient.setQueryData(key, {
				items: [
					{ currencyCode: "USD", sum: 600n },
					{ currencyCode: "EUR", sum: 1300n },
				],
			});
		}
		mutation?.revertFn?.();
		for (const key of keys) {
			expect(queryClient.getQueryData(key)?.items).toStrictEqual([
				{ currencyCode: "USD", sum: 1600n },
				{ currencyCode: "EUR", sum: 100n },
			]);
		}
	});
});
