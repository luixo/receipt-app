/// <reference types="vite/client" />
import "./prelude";
import { createElement } from "react";

import * as Sentry from "@sentry/tanstackstart-react";
import type { AnyRouter } from "@tanstack/react-router";
import type { HandlerCallback } from "@tanstack/react-router/ssr/server";
import {
	createSsrStreamResponse,
	getSsrStatus,
	transformReadableStreamWithRouter,
} from "@tanstack/react-router/ssr/server";
import { StartServer } from "@tanstack/react-start-server";
import { createStartHandler, getRequest } from "@tanstack/react-start/server";
import { createServerEntry } from "@tanstack/react-start/server-entry";
import ReactDOMServer from "react-dom/server";
import { keys } from "remeda";

import { encryptTag } from "~utils/server/tag";
import { env } from "~web/utils/env";

import type { TreeRouter } from "./router";
import { dataCollection, ignoreOutgoingRequests } from "./sentry";

const sentryDsn = import.meta.env.VITE_SENTRY_DSN;
if (sentryDsn) {
	Sentry.init({
		dsn: sentryDsn,
		dataCollection,
		tracesSampleRate: 1,
		integrations: [
			Sentry.nativeNodeFetchIntegration({ ignoreOutgoingRequests }),
		],
	});
}

/* oxlint-disable no-console */

if (env.FRONTEND_TESTING) {
	const consoleLogMethods = {
		log: console.log,
		info: console.info,
		warn: console.warn,
		error: console.error,
	};
	for (const method of keys(consoleLogMethods)) {
		console[method] = (...args) => {
			let testId = "unknown";
			try {
				const request = getRequest();
				testId = request.headers.get("x-test-id") ?? "no-test-id";
			} catch {
				/* empty */
			}
			consoleLogMethods[method].apply(console, [encryptTag(testId), ...args]);
		};
	}
}
/* oxlint-enable no-console */

// Adapted from TanStack's renderRouterToStream, logging only the error message
// instead of React's ~100 line component stack:
// https://github.com/TanStack/router/blob/main/packages/react-router/src/ssr/renderRouterToStream.tsx
const renderServerStream: HandlerCallback<AnyRouter> = async ({
	request,
	router,
	responseHeaders,
}) => {
	const stream = await ReactDOMServer.renderToReadableStream(
		createElement(StartServer, { router }),
		{
			signal: request.signal,
			nonce: router.options.ssr?.nonce,
			progressiveChunkSize: Number.POSITIVE_INFINITY,
			onError: (error) => {
				if (error instanceof Error && error.name === "AbortError") {
					return;
				}
				// oxlint-disable-next-line no-console
				console.error(
					`Error in renderToReadableStream: ${
						error instanceof Error ? error.message : String(error)
					}`,
				);
			},
		},
	);
	const responseStream = transformReadableStreamWithRouter(router, stream, {
		onAbort: () => {
			stream.cancel().catch(() => undefined);
		},
	});
	return createSsrStreamResponse(
		router,
		new Response(responseStream, {
			status: getSsrStatus(router),
			headers: responseHeaders,
		}),
	);
};

const fetch = createStartHandler<TreeRouter>(renderServerStream);

export default createServerEntry({ fetch });
