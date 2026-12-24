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
let connection: Promise<Bun.RedisClient> | undefined = undefined;
const getCacheDb = async () => {
	const database = new Bun.RedisClient(env.CACHE_DATABASE_URL, {
		autoReconnect: false,
		enableOfflineQueue: false,
	});
	// RedisClient only exposes callbacks, not EventTarget.
	// oxlint-disable-next-line unicorn/prefer-add-event-listener
	database.onclose = (error) => {
		connection = undefined;
		logger.warn("Redis connection closed", { error });
	};
	await database.connect();
	return database;
};

export const getRedisClient = () => {
	connection ??= getCacheDb();
	return connection;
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
				await (opts?.expiryInS === undefined
					? database.set(key, value)
					: database.setex(key, opts.expiryInS, value));
			},
		};
	} catch (error) {
		throw new Error("Could not connect to the cache database.", {
			cause: error,
		});
	}
};
