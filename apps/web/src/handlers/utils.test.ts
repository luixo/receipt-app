import { faker } from "@faker-js/faker";
import { createTRPCClient } from "@trpc/client";
import type { AnyTRPCRouter } from "@trpc/server";

import type { CurrencyCode } from "~app/utils/currency";
import type { GetLinksOptions, SimpleHeaders } from "~app/utils/trpc";
import { getLinks } from "~app/utils/trpc";
import type { TestContext } from "~tests/backend/utils/test";
import { serveTestRouter } from "~tests/utils/server";
import { CURRENCY_CODES } from "~utils/currency-data";
import { wait } from "~utils/promise";

export const getRandomCurrencyCode = (): CurrencyCode =>
	faker.helpers.arrayElement(CURRENCY_CODES);

export const getTestClient = <R extends AnyTRPCRouter>(
	ctx: TestContext,
	url: URL,
	{
		captureError,
		headers,
		useBatch,
	}: {
		captureError?: GetLinksOptions["captureError"];
		headers?: SimpleHeaders;
		useBatch?: boolean;
	} = {},
) =>
	createTRPCClient<R>({
		links: getLinks({
			debug: false,
			url: url.toString(),
			source: "test",
			keepError: !captureError,
			useBatch,
			headers: {
				"x-test-id": ctx.task.id,
				...headers,
			},
			captureError: captureError || (() => "unknown"),
		}),
	});

export const withTestServer = async <R extends AnyTRPCRouter>(
	{ database, ...ctx }: TestContext,
	router: R,
	fn: (opts: { url: URL }) => Promise<void>,
) => {
	const server = serveTestRouter({
		router,
		createContext: ({ req, resHeaders }) => ({
			...ctx,
			database: database?.instance,
			reqHeaders: req.headers,
			resHeaders,
		}),
	});
	try {
		await fn({ url: server.url });
	} finally {
		await server.stop(true);
	}
};

export const runInBand = <T extends readonly (() => Promise<unknown>)[] | []>(
	promiseFns: T,
) =>
	Promise.all(
		promiseFns.map(async (promiseFn, index) => {
			await wait(50 * index);
			return promiseFn();
		}),
	) as Promise<{ -readonly [P in keyof T]: Awaited<ReturnType<T[P]>> }>;
