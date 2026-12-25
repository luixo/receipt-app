import { noop } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { UserScreen } from "~app/features/user/user-screen";
import { exportReceipts } from "~web/utils/export-receipts";
import { getTitle } from "~web/utils/i18n";
import { getLoaderTrpcClient } from "~web/utils/trpc";

export const Route = createFileRoute("/_protected/user")({
	component: () => <UserScreen exportReceipts={exportReceipts} />,
	loader: async (ctx) => {
		await ctx.context.i18nContext.loadNamespaces("user");
		const trpc = getLoaderTrpcClient(ctx.context);
		await ctx.context.queryClient
			.query(trpc.user.get.queryOptions())
			.catch(noop);
	},
	head: ({ match }) => ({
		meta: [{ title: getTitle(match.context.i18nContext, "user") }],
	}),
});
