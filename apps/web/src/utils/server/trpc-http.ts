import { TRPCError } from "@trpc/server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";

import { DEFAULT_TRPC_ENDPOINT } from "~app/contexts/links-context";
import { router } from "~web/handlers";
import { getRateLimitedContext } from "~web/utils/server/rate-limit";
import { createServerContext } from "~web/utils/server/trpc";

export const handleTrpcRequest = (request: Request, overrides?: object) => {
	const context = createServerContext(request);
	let retryAfter = 0;
	return fetchRequestHandler({
		endpoint: DEFAULT_TRPC_ENDPOINT,
		req: request,
		router,
		createContext: async ({ info }) => {
			// Don't let one batch submit many password or recovery attempts.
			if (
				info.calls.length > 1 &&
				info.type === "mutation" &&
				info.calls.some(
					({ path }) =>
						path.startsWith("auth.") || path === "resetPasswordIntentions.add",
				)
			) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "Send authentication requests individually.",
				});
			}
			const { ctx, retryAfter: wait } = await getRateLimitedContext(
				context,
				info.calls[0]?.path,
			);
			retryAfter = wait;
			if (retryAfter) {
				throw new TRPCError({
					code: "TOO_MANY_REQUESTS",
					message: `Too many requests. Try again in ${retryAfter} seconds.`,
				});
			}
			return ctx;
		},
		onError: ({ error, type, path, ctx }) => {
			if (!ctx || (error.code === "UNAUTHORIZED" && path === "user.get")) {
				return;
			}
			ctx.logger.error(`[${error.code}] ${type} "${path}"`);
		},
		responseMeta: () =>
			retryAfter
				? { status: 429, headers: { "Retry-After": String(retryAfter) } }
				: { status: 200, headers: context.resHeaders },
		...overrides,
	});
};
