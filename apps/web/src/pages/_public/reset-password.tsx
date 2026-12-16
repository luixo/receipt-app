import { noop } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ResetPasswordScreen } from "~app/features/reset-password/reset-password-screen";
import { getTitle } from "~web/utils/i18n";
import { searchParamsWithDefaults } from "~web/utils/navigation";
import { getLoaderTrpcClient } from "~web/utils/trpc";

export const Route = createFileRoute("/_public/reset-password")({
	component: ResetPasswordScreen,
	...searchParamsWithDefaults("/_public/reset-password"),
	loaderDeps: (opts) => ({ token: opts.search.token }),
	loader: async (ctx) => {
		await ctx.context.i18nContext.loadNamespaces("reset-password");
		const trpc = getLoaderTrpcClient(ctx.context);
		if (ctx.deps.token) {
			await ctx.context.queryClient
				.query(
					trpc.resetPasswordIntentions.get.queryOptions({
						token: ctx.deps.token,
					}),
				)
				.catch(noop);
		}
	},
	head: ({ match }) => ({
		meta: [{ title: getTitle(match.context.i18nContext, "resetPassword") }],
	}),
});
