import { BOT_AUTH_HEADER } from "@ra/web/src/utils/server/bot";
import {
	createTRPCClient,
	httpBatchStreamLink,
	unstable_localLink as localLink,
} from "@trpc/client";
import type { AnyRouter } from "@trpc/server/unstable-core-do-not-import";
import * as crypto from "node:crypto";
import { doNothing } from "remeda";
import { v4 } from "uuid";

import type { AppRouter } from "~app/trpc";
import { getDatabase } from "~db/database";
import { transformer } from "~utils/transformer";
import type { UnauthorizedContext } from "~web/handlers/context";
import { baseLogger } from "~web/providers/server/logger";
import { env } from "~web/utils/env";

/* c8 ignore start */
export const createServerContext = (req: Request): UnauthorizedContext => {
	const active = env.EMAIL_SERVICE_ACTIVE;
	if (active && !env.BASE_URL) {
		throw new Error(
			"Expected to have env variable BASE_URL while creating context with active email",
		);
	}
	return {
		logger: baseLogger,
		database: getDatabase({
			logger: req.headers.get("x-debug")
				? baseLogger.with({ url: req.url || "unknown" })
				: undefined,
			connectionString: env.DATABASE_URL,
			sharedKey: "tRPC",
		}),
		emailOptions: {
			getActive: () => active,
			setActive: () => {
				doNothing();
			},
		},
		baseUrl: env.BASE_URL || "http://example.com/",
		cacheDbOptions: {},
		exchangeRateOptions: {},
		s3Options: {},
		botOptions: {
			links: [
				httpBatchStreamLink({
					url: env.BOT_SERVER_URL,
					headers: {
						[BOT_AUTH_HEADER]: env.BOT_AUTH_TOKEN,
					},
				}),
			],
		},
		getSalt: () => crypto.randomBytes(64).toString("hex"),
		getUuid: () => v4(),
		reqHeaders: req.headers,
		resHeaders: new Headers(),
	};
};
/* c8 ignore stop */

export const getLocalServerTrpcClient = <R extends AnyRouter = AppRouter>(
	router: R,
	req: Request,
) =>
	createTRPCClient<R>({
		links: [
			localLink({
				router,
				transformer,
				createContext: () => Promise.resolve(createServerContext(req)),
			}),
		],
	});
