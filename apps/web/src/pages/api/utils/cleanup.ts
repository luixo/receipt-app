import { createFileRoute } from "@tanstack/react-router";

import { router } from "~web/handlers/index";
import { getRateLimitedContext } from "~web/utils/server/rate-limit";
import {
	createServerContext,
	getLocalServerTrpcClient,
} from "~web/utils/server/trpc";

export const Route = createFileRoute("/api/utils/cleanup")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				try {
					const { ctx, retryAfter } = await getRateLimitedContext(
						createServerContext(request),
					);
					if (retryAfter) {
						return new Response("Too many requests.", {
							status: 429,
							headers: { "Retry-After": String(retryAfter) },
						});
					}
					const client = getLocalServerTrpcClient(router, ctx);
					const [
						{ count: removedSessions },
						{ count: removedResetPasswordIntentions },
					] = await Promise.all([
						client.sessions.cleanup.mutate(),
						client.resetPasswordIntentions.cleanup.mutate(),
					]);

					return new Response(
						`Removed ${removedSessions} sessions and ${removedResetPasswordIntentions} reset password intentions`,
					);
				} catch (error) {
					return new Response(`Error on cleanup: ${String(error)}`, {
						status: 500,
					});
				}
			},
		},
	},
});
