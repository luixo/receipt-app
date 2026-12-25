import { QueryClient } from "@tanstack/react-query";
import { requestHandler } from "@tanstack/react-start/server";
import { TRPCClientError } from "@trpc/client";
import { fromEntries, pick } from "remeda";
import { describe, expect, vi } from "vitest";

import { AUTH_COOKIE } from "~app/utils/auth";
import { createContext } from "~tests/backend/utils/context";
import {
	insertReceipt,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import { test } from "~tests/backend/utils/test";
import { apiCookieNames } from "~utils/mocks";
import { router as appRouter } from "~web/handlers/index";
import { t } from "~web/handlers/trpc";
import { withTestServer } from "~web/handlers/utils.test";
import * as server from "~web/utils/server/trpc";

import { getLoaderTrpcClient } from "./trpc";

const router = t.router({
	getHeaders: t.procedure.query(({ ctx }) =>
		fromEntries([...ctx.reqHeaders.entries()]),
	),
});

describe("Server tRPC client", () => {
	test("queries run without HTTP", async () => {
		const client = server.getLocalServerTrpcClient(
			appRouter,
			server.createServerContext(new Request("http://example.com/")),
		);
		const result = await client.utils.ping.query({ timeout: 0 });
		expect(result).toStrictEqual({ message: "PONG" });
	});

	test("auth errors retain their tRPC code", async () => {
		const client = server.getLocalServerTrpcClient(
			appRouter,
			server.createServerContext(new Request("http://example.com/")),
		);
		await expect(client.user.get.query()).rejects.toMatchObject({
			data: { code: "UNAUTHORIZED" },
		});
		await expect(client.user.get.query()).rejects.toBeInstanceOf(
			TRPCClientError,
		);
	});
});

describe("Loader tRPC client", () => {
	test("a full 100-receipt page batches its detail queries in production", async ({
		ctx,
	}) => {
		const { userId, sessionId } = await insertUserWithSession(ctx);
		await Promise.all(
			Array.from({ length: 100 }, () => insertReceipt(ctx, userId)),
		);
		const context = vi
			.spyOn(server, "createServerContext")
			.mockImplementation((request) =>
				createContext(ctx, { reqHeaders: request.headers }),
			);
		vi.stubEnv("MODE", "production");
		try {
			const queryClient = new QueryClient();
			const client = getLoaderTrpcClient({
				queryClient,
				request: new Request("https://example.com/receipts?limit=100", {
					headers: { cookie: `${AUTH_COOKIE}=${sessionId}` },
				}),
			});
			await queryClient.query(client.user.get.queryOptions());
			const list = await queryClient.query(
				client.receipts.getPaged.queryOptions({
					limit: 100,
					cursor: 0,
					orderBy: "date-desc",
				}),
			);
			const receipts = await Promise.all(
				list.items.map(({ id }) =>
					queryClient.query(client.receipts.get.queryOptions({ id })),
				),
			);
			expect(receipts).toHaveLength(100);
			expect(context).toHaveBeenCalledTimes(3);
		} finally {
			vi.unstubAllEnvs();
			context.mockRestore();
		}
	});

	test("SSR batches share the visitor's IP limit and retain rate-limit errors", async () => {
		const load = requestHandler(async (request) => {
			const queryClient = new QueryClient();
			const client = getLoaderTrpcClient({ queryClient, request });
			const [result, user] = await Promise.allSettled([
				queryClient.query(client.utils.ping.queryOptions({ timeout: 0 })),
				queryClient.query(client.user.get.queryOptions()),
			]);
			if (result.status === "rejected") {
				const error = result.reason as TRPCClientError<typeof appRouter>;
				if (error.meta?.response instanceof Response) {
					return new Response(error.data?.code, {
						status: error.meta.response.status,
					});
				}
				throw error;
			}
			const error =
				user.status === "rejected"
					? (user.reason as TRPCClientError<typeof appRouter>)
					: undefined;
			return new Response(error?.data?.code);
		});
		const visit = async (ip: string) => {
			const response = await load(
				Object.assign(new Request("https://example.com/"), { ip }),
				{},
			);
			return { status: response.status, body: await response.text() };
		};
		vi.stubEnv("MODE", "production");
		try {
			const ip = "192.0.2.4";
			const allowed = await Promise.all(
				Array.from({ length: 10 }, () => visit(ip)),
			);
			expect(allowed.every(({ body }) => body === "UNAUTHORIZED")).toBe(true);
			await expect(visit(ip)).resolves.toStrictEqual({
				status: 429,
				body: "TOO_MANY_REQUESTS",
			});
			await expect(visit("192.0.2.5")).resolves.toMatchObject({ status: 200 });
		} finally {
			vi.unstubAllEnvs();
		}
	});

	test("uses HTTPS directly behind a TLS-terminating proxy", async () => {
		const fetch = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(
				Response.json({ result: { data: { json: { message: "PONG" } } } }),
			);
		try {
			const queryClient = new QueryClient();
			const client = getLoaderTrpcClient({
				queryClient,
				request: new Request("http://receipt.luixo.me/receipts", {
					headers: {
						"x-forwarded-proto": "https",
						cookie: "authToken=test-session",
					},
				}),
			});
			await queryClient.query(client.utils.ping.queryOptions({ timeout: 0 }));
			expect(fetch).toHaveBeenCalledWith(
				expect.stringMatching(/^https:\/\/receipt\.luixo\.me\//),
				expect.objectContaining({
					headers: {
						cookie: "authToken=test-session",
						"x-forwarded-proto": "https",
						"x-source": "ssr-loader",
					},
				}),
			);
		} finally {
			fetch.mockRestore();
		}
	});

	test("Queries run locally", async ({ ctx }) => {
		await withTestServer(ctx, appRouter, async ({ url }) => {
			const queryClient = new QueryClient();
			const client = getLoaderTrpcClient({
				queryClient,
				request: new Request(url),
			});
			const result = await queryClient.query(
				client.utils.ping.queryOptions({ timeout: 0 }),
			);
			expect(result).toStrictEqual({ message: "PONG" });
		});
	});

	test("Proxy requests retain HTTP routing", async ({ ctx }) => {
		await withTestServer(ctx, router, async ({ url }) => {
			const queryClient = new QueryClient();
			url.searchParams.set("debug", "true");
			const client = getLoaderTrpcClient<typeof router>({
				queryClient,
				request: new Request(url, {
					headers: { cookie: `${apiCookieNames.proxyPort}=1234` },
				}),
			});
			const resultHeaders = await queryClient.query(
				client.getHeaders.queryOptions(),
			);
			const expectedHeaders = [
				["x-debug", "true"],
				["x-source", "ssr-loader"],
				["host", url.host],
			] as const;
			expect(
				pick(
					resultHeaders,
					expectedHeaders.map(([key]) => key),
				),
			).toStrictEqual<typeof resultHeaders>(fromEntries(expectedHeaders));
		});
	});
});
