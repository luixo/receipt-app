import { TRPCClientError } from "@trpc/client";
import { TRPC_ERROR_CODES_BY_KEY } from "@trpc/server/rpc";
import { describe, expect } from "vitest";

import type { AppRouter } from "~app/trpc";
import { AUTH_COOKIE } from "~app/utils/auth";
import { createAuthContext } from "~tests/backend/utils/context";
import { insertUserWithSession } from "~tests/backend/utils/data";
import { expectTRPCError } from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";

import { router } from "./index";
import { getTestClient, withTestServer } from "./utils.test";

const createCaller = t.createCallerFactory(router);

describe("errors formatting", () => {
	// Covering errorFormatter function
	test("client error formatter works", async ({ ctx }) => {
		await withTestServer(ctx, router, async ({ url }) => {
			const client = getTestClient<typeof router>(ctx, url, {
				headers: { cookie: `${AUTH_COOKIE}=fake` },
			});
			const queryError = await client.user.get.query().catch((error) => error);
			expect(queryError).toBeInstanceOf(TRPCClientError);
			const typedError = queryError as TRPCClientError<typeof router>;
			expect(typedError.shape).toStrictEqual<(typeof typedError)["shape"]>({
				code: TRPC_ERROR_CODES_BY_KEY.UNAUTHORIZED,
				message: "Session id mismatch",
				data: {
					code: "UNAUTHORIZED",
					httpStatus: 401,
					path: "user.get",
				},
			});
		});
	});

	test("serialized recovery errors omit credentials", async ({ ctx }) => {
		await withTestServer(ctx, router, async ({ url }) => {
			const client = getTestClient<typeof router>(ctx, url);
			const token = ctx.getTestUuid();
			const password = "synthetic-password";
			const failure = await client.auth.resetPassword
				.mutate({ token, password })
				.catch((error: unknown) => error);
			expect(failure).toBeInstanceOf(TRPCClientError);
			const serialized = JSON.stringify(
				(failure as TRPCClientError<typeof router>).shape,
			);
			expect(serialized).not.toContain(token);
			expect(serialized).not.toContain(password);
		});
	});

	test("zod error formatting", async ({ ctx }) => {
		const { sessionId } = await insertUserWithSession(ctx);
		const caller = createCaller(createAuthContext(ctx, sessionId));
		await expectTRPCError(
			() => caller.peers.add({ name: "", publicName: "" }),
			"BAD_REQUEST",
			`Zod errors\n\nAt "name": Minimal length for peer name is 1\n\nAt "publicName": Minimal length for peer name is 1`,
		);
		await expectTRPCError(
			() => caller.peers.add({ name: "" }),
			"BAD_REQUEST",
			`Zod error\n\nAt "name": Minimal length for peer name is 1`,
		);
		await expectTRPCError(
			// @ts-expect-error Type misuse for testing purposes
			() => caller.peers.add(12),
			"BAD_REQUEST",
			`Zod error\n\nAt "<root>": Invalid input: expected object, received number`,
		);
	});
});

test("error is captured", async ({ ctx }) => {
	await withTestServer(ctx, router, async ({ url }) => {
		const client = getTestClient<typeof router>(ctx, url, {
			captureError: (error) => {
				ctx.logger.warn(`Captured error: "${error.message}"`);
				return "transaction-id";
			},
			headers: { cookie: `${AUTH_COOKIE}=fake` },
		});
		const caughtError = await client.user.get.query().catch((error) => error);
		expect(caughtError).toBeInstanceOf(TRPCClientError);
		const errorComponents = (
			caughtError as TRPCClientError<AppRouter>
		).message.split("\n");
		expect(errorComponents).toStrictEqual([
			"Internal server error",
			'Error fingerprint "transaction-id"',
			"Session id mismatch",
			...errorComponents.slice(3),
		]);
		expect(ctx.logger.getMessages()).toStrictEqual([
			['Captured error: "Session id mismatch"'],
		]);
	});
});
