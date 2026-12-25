import { describe, expect, vi } from "vitest";

import { createAuthContext, createContext } from "~tests/backend/utils/context";
import { insertUserWithSession } from "~tests/backend/utils/data";
import { test } from "~tests/backend/utils/test";
import { getServerRouteMethod } from "~web/pages/api/utils.test";
import * as trpc from "~web/utils/server/trpc";

import { Route } from "./receipt-export";

const getMethod = getServerRouteMethod(Route, "GET");
const download = () =>
	getMethod({
		pathname: "/api/receipt-export",
		request: new Request("https://receipt.test/api/receipt-export"),
		params: {},
	});

describe("receipt export download", () => {
	test("returns a private ZIP attachment", async ({ ctx }) => {
		const { sessionId } = await insertUserWithSession(ctx);
		vi.spyOn(trpc, "createServerContext").mockReturnValueOnce(
			createAuthContext(ctx, sessionId),
		);
		const result = await download();
		expect(result.status).toBe(200);
		expect(result.headers.get("cache-control")).toBe("private, no-store");
		expect(result.headers.get("content-disposition")).toBe(
			'attachment; filename="receipts.zip"',
		);
		expect(result.headers.get("content-type")).toBe("application/zip");
		const files = await new globalThis.Bun.Archive(
			await result.arrayBuffer(),
		).files();
		expect(files.has("receipts.csv")).toBe(true);
	});

	test("rejects anonymous requests without exposing details", async ({
		ctx,
	}) => {
		vi.spyOn(trpc, "createServerContext").mockReturnValueOnce(
			createContext(ctx),
		);
		const result = await download();
		expect(result.status).toBe(401);
		await expect(result.text()).resolves.toBe("");
	});
});
