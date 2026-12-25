import type { AnyRoute } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import type { Register, RouteMethodHandlerFn } from "@tanstack/react-start";
import { proxyRequest } from "@tanstack/react-start/server";

import { apiCookieNames } from "~utils/mocks";
import { transformer } from "~utils/transformer";
import { env } from "~web/utils/env";
import { getCookie } from "~web/utils/server/cookies";
import { handleTrpcRequest } from "~web/utils/server/trpc-http";

type Callback = RouteMethodHandlerFn<
	Register,
	AnyRoute,
	"/api/trpc/$",
	unknown,
	unknown,
	unknown,
	unknown
>;

const getTestRequestHandlerProps = ({
	// @ts-expect-error This is a hack for tests
	router: overrideRouter,
}: Omit<Parameters<Callback>[0], "request">): object => {
	if (import.meta.env.MODE !== "test" || !env.BACKEND_TESTING) {
		return {};
	}
	return { endpoint: "", router: overrideRouter as unknown };
};

const redirectTestHandler = async (
	request: Request,
	cookieHeader: string,
	proxyPort: string,
) => {
	if (import.meta.env.MODE !== "test") {
		// oxlint-disable-next-line no-console
		console.warn(
			"You are trying to use proxying without activating --mode=test",
		);
		return new Response("Proxying is only allowed in test mode", {
			status: 403,
		});
	}
	const proxyUrl = new URL(request.url);
	proxyUrl.port = proxyPort;
	request.headers.set(
		"cookie",
		cookieHeader
			.replace(
				new RegExp(
					String.raw`(?:^|;\s*)(${apiCookieNames.proxyPort}=[^;]+)(?=;|$)`,
				),
				"",
			)
			.replace(/^;/, "") || "",
	);
	const { body, status, statusText, headers } = await proxyRequest(
		proxyUrl.toString(),
		{ headers: request.headers, fetchOptions: { signal: request.signal } },
	);
	return new Response(body, { status, statusText, headers });
};

const callback = async (
	request: Request,
	rest: Omit<Parameters<Callback>[0], "request">,
) => {
	const cookieHeader = request.headers.get("cookie") ?? "";
	const proxyPort = getCookie(cookieHeader, apiCookieNames.proxyPort);
	if (proxyPort) {
		return redirectTestHandler(request, cookieHeader, proxyPort);
	}
	if (import.meta.env.MODE === "test" && env.FRONTEND_TESTING) {
		return Response.json({
			error: transformer.serialize({
				code: 400,
				message: [
					"Unexpected test mode tRPC fetch for url",
					decodeURIComponent(request.url),
				].join("\n"),
			}),
		});
	}
	return handleTrpcRequest(request, getTestRequestHandlerProps(rest));
};

export const Route = createFileRoute("/api/trpc/$")({
	server: {
		handlers: {
			GET: ({ request, ...rest }) => callback(request, rest),
			POST: ({ request, ...rest }) => callback(request, rest),
		},
	},
});
