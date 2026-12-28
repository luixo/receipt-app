import { useQueries } from "@tanstack/react-query";

import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useMountEffect } from "~app/hooks/use-mount-effect";
import type { ReceiptPageEntry } from "~app/trpc-types";
import { useTRPC } from "~app/utils/trpc";

export const useOwnedReceiptIds = (items: ReceiptPageEntry[]) => {
	const trpc = useTRPC();
	// Receipt details may already be cached during hydration but not during SSR.
	const [mounted, { setTrue: setMounted }] = useBooleanState();
	useMountEffect(setMounted);
	return useQueries({
		queries: mounted
			? items.map(({ id }) =>
					trpc.receipts.get.queryOptions({ id }, { enabled: false }),
				)
			: [],
		combine: (queries) =>
			queries.flatMap(({ data: receipt }) =>
				receipt && receipt.selfPeerId === receipt.ownerPeerId
					? [receipt.id]
					: [],
			),
	});
};
