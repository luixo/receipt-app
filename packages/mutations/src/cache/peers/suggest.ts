import type { TRPCQueryInput } from "~app/trpc";

import type { ControllerContext } from "../../types";

export type Filters = Pick<TRPCQueryInput<"peers.suggest">, "options">;

export const getController = ({ queryClient, trpc }: ControllerContext) => ({
	invalidate: (filters?: Filters) =>
		Promise.all([
			queryClient.invalidateQueries(
				trpc.peers.suggest.infiniteQueryFilter(filters),
			),
			queryClient.invalidateQueries(trpc.peers.suggestTop.queryFilter(filters)),
		]),
});
