import { createClient } from "redis";

import { getServerLogger } from "~utils/server/logger";
import type { UnauthorizedContext } from "~web/handlers/context";
import { env } from "~web/utils/env";

export type CacheDbOptions = {
	mock?: CacheInstance;
};

export type CacheInstance = {
	getValue: (key: string) => Promise<string | null>;
	setValue: (
		key: string,
		value: string,
		opts?: { expiryInS?: number },
	) => Promise<void>;
};

const logger = getServerLogger("cache-db");
const connectRedis = () => {
	const database = createClient({
		url: env.CACHE_DATABASE_URL,
		socket: {
			reconnectStrategy: false,
		},
	});
	database.on("error", (error) =>
		logger.error("Redis connection error", { error }),
	);
	return { database, ready: database.connect() };
};
let connection: ReturnType<typeof connectRedis> | undefined = undefined;

export const getRedisClient = () => {
	if (!connection?.database.isOpen) {
		connection = connectRedis();
	}
	return connection.ready;
};

export const getCacheInstance = async (
	ctx: UnauthorizedContext,
): Promise<CacheInstance> => {
	if (ctx.cacheDbOptions.mock) {
		return ctx.cacheDbOptions.mock;
	}

	try {
		const database = await getRedisClient();
		return {
			getValue: (key) => database.get(key),
			setValue: async (key, value, opts) => {
				await database.set(key, value, {
					expiration:
						opts?.expiryInS === undefined
							? undefined
							: { type: "EX", value: opts.expiryInS },
				});
			},
		};
	} catch {
		throw new Error(`Cache DB did not response to ping`);
	}
};
