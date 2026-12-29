import type { MutationFilters } from "@tanstack/react-query";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { isDeepEqual } from "remeda";

import { useTRPC } from "~app/utils/trpc";
import type { DebtId } from "~db/ids";

export const useAcceptanceGuard = (id?: DebtId) => {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	const filters: MutationFilters = {
		mutationKey: trpc.debtIntentions.accept.mutationKey(),
		predicate: ({ state }) => !id || isDeepEqual(state.variables, { id }),
	};
	return {
		isPending: useIsMutating(filters) !== 0,
		// A second press can arrive before the disabled state renders.
		isPendingNow: () => queryClient.isMutating(filters) !== 0,
	};
};
