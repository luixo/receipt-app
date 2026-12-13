import { assert } from "vitest";

import type { SessionId } from "~db/ids";
import type { TestContext } from "~tests/backend/utils/test";
import { env } from "~web/utils/env";
import { BOT_AUTH_HEADER } from "~web/utils/server/bot";

type ContextOptions = {
	reqHeaders?: Headers | Record<string, string>;
	resHeaders?: Headers;
};

export const createContext = (
	ctx: TestContext,
	{
		reqHeaders = new Headers(),
		resHeaders = new Headers(),
	}: ContextOptions = {},
) => {
	const { database, ...rest } = ctx;
	assert(database, "tRPC context require database to exist");
	return {
		...rest,
		database: database.instance,
		reqHeaders: new Headers(reqHeaders),
		resHeaders,
	};
};

export const createBotContext = (
	ctx: TestContext,
	{ reqHeaders, ...options }: ContextOptions = {},
) => {
	const headers = new Headers(reqHeaders);
	headers.set("x-test-id", ctx.task.id);
	headers.set(BOT_AUTH_HEADER, env.BOT_AUTH_TOKEN);
	return createContext(ctx, { reqHeaders: headers, ...options });
};

export const createAuthContext = (
	ctx: TestContext,
	sessionId: SessionId,
	{ reqHeaders, ...options }: ContextOptions = {},
) => {
	const headers = new Headers(reqHeaders);
	headers.set("x-test-id", ctx.task.id);
	headers.append("Cookie", `authToken=${sessionId}`);
	return createContext(ctx, {
		reqHeaders: headers,
		...options,
	});
};
