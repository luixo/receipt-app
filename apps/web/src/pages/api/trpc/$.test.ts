import { faker } from "@faker-js/faker";
import type { proxyRequest } from "@tanstack/react-start/server";
import { TRPCClientError } from "@trpc/client";
import type { AnyTRPCProcedure, inferProcedureInput } from "@trpc/server";
import { TRPCError } from "@trpc/server";
import { stringifyCookie } from "cookie";
import { entries, fromEntries, pick } from "remeda";
import type { SuperJSONResult } from "superjson";
import { assert, describe, expect, vi } from "vitest";
import { z } from "zod";

import { AUTH_COOKIE } from "~app/utils/auth";
import { test } from "~tests/backend/utils/test";
import { apiCookieNames } from "~utils/mocks";
import { transformer } from "~utils/transformer";
import type { FlattenObject, UnionToIntersection } from "~utils/types";
import { router as appRouter } from "~web/handlers";
import type { UnauthorizedContext } from "~web/handlers/context";
import { t } from "~web/handlers/trpc";
import { withTestServer } from "~web/handlers/utils.test";
import { getServerRouteMethod } from "~web/pages/api/utils.test";
import { baseLogger } from "~web/providers/server/logger";
import { BOT_AUTH_HEADER } from "~web/utils/server/bot";

import { Route } from "./$";

const proxySpy = vi.hoisted(() =>
	vi.fn<() => Promise<Response>>(() =>
		Promise.resolve(new Response("Spy body")),
	),
);
vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
	// oxlint-disable-next-line typescript/consistent-type-imports
	...(await importOriginal<typeof import("@tanstack/react-start/server")>()),
	proxyRequest: proxySpy,
}));

const post = getServerRouteMethod(Route, "POST");
const get = getServerRouteMethod(Route, "GET");

const handleWithError = (
	ctx: UnauthorizedContext,
	procedureName: string,
	callerName: string,
) => {
	const errorMessage = ctx.reqHeaders.get("x-error");
	if (errorMessage !== null) {
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: errorMessage,
		});
	}
	return `${procedureName}, ${callerName}`;
};

const router = t.router({
	query: t.procedure
		.input(z.object({ name: z.string() }))
		.query(({ ctx, input: { name } }) => handleWithError(ctx, "query", name)),
	mutation: t.procedure
		.input(z.object({ name: z.string() }))
		.mutation(({ ctx, input: { name } }) =>
			handleWithError(ctx, "mutation", name),
		),
	authQuery: t.procedure
		.use(async ({ ctx, next }) =>
			next({
				ctx: { ...ctx, auth: { email: ctx.reqHeaders.get("x-email") } },
			}),
		)
		.query(({ ctx }) => handleWithError(ctx, "authQuery", "anyone")),
	user: t.router({
		get: t.procedure.query(() => {
			throw new TRPCError({
				code: "UNAUTHORIZED",
				message: "You are not authorized!",
			});
		}),
	}),
	setHeader: t.procedure
		.input(z.object({ name: z.string() }))
		.query(({ ctx, input: { name } }) => {
			ctx.resHeaders.set("x-name", name);
			ctx.resHeaders.set("x-amount", "1");
		}),
});

const serializeInput = (input: object) =>
	JSON.stringify(transformer.serialize(input));

const BASE_HEADERS = { "content-type": "application/json" };

type Procedures = UnionToIntersection<
	FlattenObject<AnyTRPCProcedure, (typeof router)["_def"]["procedures"]>
>;
type Options<P extends keyof Procedures> = {
	procedure: P;
	method?: "GET" | "POST";
	headers?: Record<string, string>;
	ip?: string;
	cookies?: Record<string, string>;
	searchParams?: Record<string, string>;
	signal?: AbortSignal;
} & (undefined extends inferProcedureInput<Procedures[P]>
	? { input?: undefined }
	: { input: inferProcedureInput<Procedures[P]> });
const runRoute = async <K extends keyof Procedures>({
	procedure,
	input,
	method = "GET",
	headers,
	ip = faker.internet.ipv4(),
	cookies = {},
	searchParams,
	signal,
}: Options<K>) => {
	const url = new URL(`http://localhost:3000/${procedure}`);
	if (input && method === "GET") {
		url.searchParams.set("input", serializeInput(input));
	}
	if (searchParams) {
		for (const [key, value] of entries(searchParams)) {
			url.searchParams.set(key, value);
		}
	}
	const response = await (method === "GET" ? get : post)({
		pathname: "/api/trpc/$",
		request: Object.assign(
			new Request(url, {
				method,
				headers: {
					...BASE_HEADERS,
					cookie: stringifyCookie(cookies),
					...headers,
				},
				body: method === "POST" && input ? serializeInput(input) : undefined,
				signal,
			}),
			{ ip },
		),
		// @ts-expect-error This is a hack for tests
		router,
	});
	const base = { status: response.status, headers: response.headers };
	if (response.headers.get("content-type")?.includes("application/json")) {
		const json = (await response.json()) as
			| { error: { message: string } }
			| { result: { data: SuperJSONResult } };
		return {
			...base,
			url,
			json:
				"error" in json
					? new TRPCClientError(json.error.message, { result: json })
					: transformer.deserialize(json.result.data),
			text: "",
		};
	}
	return {
		...base,
		url,
		json: undefined,
		text: await response.text(),
	};
};

describe("tRPC endpoint", () => {
	test.each(["auth.login", "resetPasswordIntentions.add"])(
		"a batch cannot submit multiple %s attempts",
		async (procedure) => {
			const response = await post({
				pathname: "/api/trpc/$",
				request: Object.assign(
					new Request(`http://localhost/${procedure},${procedure}?batch=1`, {
						method: "POST",
						headers: BASE_HEADERS,
						body: "{}",
					}),
					{ ip: "192.0.2.3" },
				),
				// @ts-expect-error Test router override
				router: appRouter,
			});
			const error = {
				error: {
					json: { message: "Send authentication requests individually." },
				},
			};
			await expect(response.json()).resolves.toMatchObject([error, error]);
		},
	);

	test("limits requests by socket IP across methods, invalid credentials and forwarded headers", async () => {
		const query = (ip: string) =>
			runRoute({
				procedure: "query",
				input: { name: "foo" },
				ip,
				headers: { "x-forwarded-for": faker.internet.ipv4() },
			});
		const ip = "192.0.2.1";
		const responses = await Promise.all(
			Array.from({ length: 9 }, () => query(ip)),
		);
		expect(responses.every(({ status }) => status === 200)).toBe(true);
		const last = await runRoute({
			procedure: "mutation",
			method: "POST",
			ip,
			input: { name: "foo" },
			cookies: { [AUTH_COOKIE]: "invalid" },
		});
		expect(last.json).toBe("mutation, foo");
		const blocked = await runRoute({
			procedure: "setHeader",
			ip,
			input: { name: "blocked" },
			headers: { [BOT_AUTH_HEADER]: "invalid" },
		});
		expect(blocked.status).toBe(429);
		expect(blocked.headers.get("retry-after")).toBe("5");
		expect(blocked.headers.has("x-name")).toBe(false);
		await expect(query("192.0.2.2")).resolves.toMatchObject({ status: 200 });
	});

	describe("error handling", () => {
		test("errors are logged", async () => {
			const errorMessage = faker.lorem.words();
			const userAgent = faker.internet.userAgent();
			const spy = vi.spyOn(baseLogger, "error");
			await runRoute({
				procedure: "query",
				input: { name: "foo" },
				headers: { "x-error": errorMessage, "user-agent": userAgent },
			});
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy).toHaveBeenLastCalledWith(`[BAD_REQUEST] query "query"`);
			spy.mockRestore();
		});

		// see https://github.com/trpc/trpc/issues/6157
		test.todo("authorized errors are logged with extra data", async () => {
			const errorMessage = faker.lorem.words();
			const userAgent = faker.internet.userAgent();
			const email = faker.internet.email();
			const spy = vi.spyOn(baseLogger, "error");
			await runRoute({
				procedure: "authQuery",
				headers: {
					"x-error": errorMessage,
					"user-agent": userAgent,
					"x-email": email,
				},
			});
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy).toHaveBeenLastCalledWith(
				`[BAD_REQUEST] [${userAgent}] query "authQuery" (by ${email}): ${errorMessage}`,
			);
		});

		test("some errors are not logged", async () => {
			const spy = vi.spyOn(baseLogger, "error");
			await runRoute({
				procedure: "user.get",
			});
			expect(spy).toHaveBeenCalledTimes(0);
		});
	});

	describe("response meta", () => {
		test("response is always 200 even when errored", async () => {
			const name = faker.person.firstName();
			const response = await runRoute({
				procedure: "query",
				input: { name },
				headers: { "x-error": "Any error" },
			});
			expect(response.status).toStrictEqual(200);
		});

		test("response does pass headers through", async () => {
			const name = faker.person.firstName();
			const response = await runRoute({
				procedure: "setHeader",
				input: { name },
			});
			expect(response.headers.get("x-name")).toStrictEqual(name);
			expect(response.headers.get("x-amount")).toStrictEqual("1");
		});
	});

	describe("proxy port", () => {
		test("request is sent via proxy port", async ({ ctx }) => {
			await withTestServer(ctx, router, async ({ url }) => {
				const name = faker.person.firstName();
				const controllerId = "random-controller-id";
				const abortController = new AbortController();
				const { url: routeUrl } = await runRoute({
					procedure: "query",
					input: { name },
					cookies: {
						[apiCookieNames.proxyPort]: url.port,
						[apiCookieNames.controllerId]: controllerId,
					},
					signal: abortController.signal,
				});
				const expectedUrl = new URL(url);
				expectedUrl.hostname = routeUrl.hostname;
				expectedUrl.pathname = "query";
				expectedUrl.searchParams.set("input", serializeInput({ name }));
				expect(proxySpy).toHaveBeenCalledTimes(1);
				const firstCallArgs = proxySpy.mock.lastCall as
					| Parameters<typeof proxyRequest>
					| undefined;
				assert(firstCallArgs);
				expect(firstCallArgs[0]).toStrictEqual(expectedUrl.toString());
				const [, rawOptions] = firstCallArgs;
				assert(rawOptions);
				const { fetchOptions, ...options } = rawOptions;
				const signal = fetchOptions?.signal;
				assert(signal instanceof AbortSignal);
				expect(signal.aborted).toBe(false);
				abortController.abort();
				expect(signal.aborted).toBe(true);
				expect({
					...options,
					headers: options.headers
						? fromEntries([...(options.headers as Headers).entries()])
						: undefined,
				}).toStrictEqual({
					headers: {
						...BASE_HEADERS,
						cookie: stringifyCookie({
							[apiCookieNames.controllerId]: controllerId,
						}),
					},
				});
			});
		});

		test("error if trying to proxy out of test mode", async () => {
			vi.stubEnv("MODE", "not-test");
			const name = faker.person.firstName();
			const response = await runRoute({
				procedure: "query",
				input: { name },
				cookies: {
					[apiCookieNames.proxyPort]: "1000",
				},
			});
			expect(response.status).toStrictEqual(403);
			expect(response.text).toStrictEqual(
				"Proxying is only allowed in test mode",
			);
			vi.unstubAllEnvs();
		});
	});

	describe("success", () => {
		test("query with parameters", async () => {
			const name = faker.person.firstName();
			const response = await runRoute({
				procedure: "query",
				input: { name },
			});
			expect(pick(response, ["status", "json"])).toStrictEqual<
				Partial<typeof response>
			>({
				status: 200,
				json: `query, ${name}`,
			});
		});

		test("mutation with parameters", async () => {
			const name = faker.person.firstName();
			const response = await runRoute({
				method: "POST",
				procedure: "mutation",
				input: { name },
			});
			expect(pick(response, ["status", "json"])).toStrictEqual<
				Partial<typeof response>
			>({
				status: 200,
				json: `mutation, ${name}`,
			});
		});
	});
});
