import { createFileRoute } from "@tanstack/react-router";
import { getTRPCErrorFromUnknown } from "@trpc/server";
import { getHTTPStatusCodeFromError } from "@trpc/server/http";

import { procedure } from "~web/handlers/receipts/export";
import { t } from "~web/handlers/trpc";
import { createServerContext } from "~web/utils/server/trpc";

// Keep the ZIP out of JSON serialization and the client query cache.
const createCaller = t.createCallerFactory(
	t.router({ exportReceipts: procedure }),
);

export const Route = createFileRoute("/api/receipt-export")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const ctx = createServerContext(request);
				const headers = ctx.resHeaders;
				headers.set("Cache-Control", "private, no-store");
				try {
					const zip = await createCaller(ctx).exportReceipts();
					headers.set("Content-Type", "application/zip");
					headers.set(
						"Content-Disposition",
						'attachment; filename="receipts.zip"',
					);
					return new Response(zip, { headers });
				} catch (error) {
					const status = getHTTPStatusCodeFromError(
						getTRPCErrorFromUnknown(error),
					);
					ctx.logger.error("Receipt export failed", { status });
					return new Response(null, { status, headers });
				}
			},
		},
	},
});
