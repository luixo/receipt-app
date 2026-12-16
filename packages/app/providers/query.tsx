import React from "react";

import { QueryClientProvider } from "@tanstack/react-query";

import type { QueryClientsRecord } from "~app/contexts/query-clients-context";
import {
	QueryClientsContext,
	getQueryClient,
} from "~app/contexts/query-clients-context";

type Props = {
	queryClientKey: keyof QueryClientsRecord;
};

export const QueryProvider: React.FC<React.PropsWithChildren<Props>> = ({
	queryClientKey,
	children,
}) => {
	const [queryClients, setQueryClients] = React.use(QueryClientsContext);
	const queryClient = React.useMemo(
		() => queryClients[queryClientKey] ?? getQueryClient(),
		[queryClientKey, queryClients],
	);
	React.useEffect(() => {
		setQueryClients((prevQueryClients) => {
			if (prevQueryClients[queryClientKey]) {
				return prevQueryClients;
			}
			return {
				...prevQueryClients,
				[queryClientKey]: queryClient,
			};
		});
	}, [queryClient, queryClientKey, setQueryClients]);
	// Query observers keep the client they were created with.
	return (
		<QueryClientProvider key={String(queryClientKey)} client={queryClient}>
			{children}
		</QueryClientProvider>
	);
};
