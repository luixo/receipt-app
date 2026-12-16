import { noop } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { DebtScreen } from "~app/features/debt/debt-screen";
import { getTitle } from "~web/utils/i18n";
import { getLoaderTrpcClient } from "~web/utils/trpc";

export const Route = createFileRoute("/_protected/debts/$id")({
	component: DebtScreen,
	loader: async (ctx) => {
		await ctx.context.i18nContext.loadNamespaces("debts");
		const trpc = getLoaderTrpcClient(ctx.context);
		const debt = await ctx.context.queryClient.query(
			trpc.debts.get.queryOptions({ id: ctx.params.id }),
		);
		await ctx.context.queryClient
			.query(trpc.peers.get.queryOptions({ id: debt.peerId }))
			.catch(noop);
	},
	head: ({ match }) => ({
		meta: [{ title: getTitle(match.context.i18nContext, "debt") }],
	}),
});
