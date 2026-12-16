import { noop } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ConnectionIntentionsScreen } from "~app/features/connection-intentions/connection-intentions-screen";
import { getTitle } from "~web/utils/i18n";
import { getLoaderTrpcClient } from "~web/utils/trpc";

export const Route = createFileRoute("/_protected/peers/connections")({
	component: ConnectionIntentionsScreen,
	loader: async (ctx) => {
		await ctx.context.i18nContext.loadNamespaces("peers");
		const trpc = getLoaderTrpcClient(ctx.context);
		await ctx.context.queryClient
			.query(trpc.userConnectionIntentions.getAll.queryOptions())
			.catch(noop);
	},
	head: ({ match }) => ({
		meta: [{ title: getTitle(match.context.i18nContext, "peersConnections") }],
	}),
});
