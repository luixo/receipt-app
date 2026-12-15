import type { Operation, TRPCLink } from "@trpc/client";
import { TRPCClientError } from "@trpc/client";
import type { AnyRouter } from "@trpc/server";
import { observable } from "@trpc/server/observable";

export type Request = Pick<Operation, "type" | "path" | "input">;

export const createMockLink = <Router extends AnyRouter>(
	respond: (request: Request) => unknown = () => undefined,
) => {
	const requests: Request[] = [];
	const link: TRPCLink<Router> =
		() =>
		({ op: { type, path, input } }) =>
			observable((observer) => {
				const request = { type, path, input };
				requests.push(request);

				try {
					observer.next({ result: { data: respond(request) } });
				} catch (error) {
					const cause =
						error instanceof Error
							? error
							: new Error("Mock tRPC response failed", { cause: error });
					observer.error(TRPCClientError.from<Router>(cause));
					return;
				}
				observer.complete();
			});
	return { link, requests };
};
