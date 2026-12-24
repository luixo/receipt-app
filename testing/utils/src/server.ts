import type { AnyTRPCRouter } from "@trpc/server";
import type { FetchHandlerRequestOptions } from "@trpc/server/adapters/fetch";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { serve } from "bun";

export const serveTestRouter = (
	options: Pick<
		FetchHandlerRequestOptions<AnyTRPCRouter>,
		"router" | "createContext"
	>,
) =>
	serve({
		hostname: "127.0.0.1",
		port: 0,
		idleTimeout: 0,
		fetch: (req) => fetchRequestHandler({ ...options, req, endpoint: "" }),
	});
