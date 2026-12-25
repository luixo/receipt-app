import React from "react";

import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { useQueryClient } from "@tanstack/react-query";
import type {
	AsyncStorage,
	PersistedClient,
} from "@tanstack/react-query-persist-client";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";

import type { TRPCQuery, TRPCQueryKey, TRPCSplitQueryKey } from "~app/trpc";
import { transformer } from "~utils/transformer";
import type { TransformerResult } from "~utils/transformer";

const isKeyEqual = <
	T1 extends TRPCQueryKey,
	K1 extends TRPCSplitQueryKey<T1>,
	T2 extends TRPCQueryKey,
	K2 extends TRPCSplitQueryKey<T2>,
>(
	keyA: Readonly<K1>,
	keyB: Readonly<K2>,
) =>
	// Let's keep it in case deeper routing ever happens
	// oxlint-disable-next-line typescript/no-unnecessary-condition
	keyA.length === keyB.length &&
	keyA.every((element, index) => element === keyB[index]);

const PERSISTED_QUERIES: Readonly<TRPCSplitQueryKey>[] = [
	["currency", "getList"],
];

export type Props = React.PropsWithChildren<{
	storage?: AsyncStorage;
}>;

export const PersisterProvider: React.FC<Props> = ({ storage, children }) => {
	const queryClient = useQueryClient();
	const persistOptions = React.useMemo<
		React.ComponentProps<typeof PersistQueryClientProvider>["persistOptions"]
	>(
		() => ({
			// Discard the old currency list and paused mutations in major units.
			buster: "iso-4217-2026-09",
			persister: createAsyncStoragePersister({
				storage,
				serialize: (client) => JSON.stringify(transformer.serialize(client)),
				deserialize: (text) =>
					transformer.deserialize<PersistedClient>(
						JSON.parse(text) as TransformerResult,
					),
			}),
			maxAge: Temporal.Duration.from({ months: 1 }).total({
				unit: "milliseconds",
				relativeTo: Temporal.Now.plainDateISO(),
			}),
			dehydrateOptions: {
				shouldDehydrateQuery: (query) => {
					const trpcQuery = query as unknown as TRPCQuery<TRPCQueryKey>;
					return PERSISTED_QUERIES.some((persistedKey) =>
						isKeyEqual(persistedKey, trpcQuery.queryKey[0]),
					);
				},
			},
		}),
		[storage],
	);
	return (
		<PersistQueryClientProvider
			client={queryClient}
			persistOptions={persistOptions}
		>
			{children}
		</PersistQueryClientProvider>
	);
};
