import React from "react";

import { QueryClientsContext } from "~app/contexts/query-clients-context";
import type { QueryClientsRecord } from "~app/contexts/query-clients-context";
import { QueryProvider } from "~app/providers/query";

type Props = {
	getQueryClientsRecord: () => QueryClientsRecord;
	initialQueryClientKey: keyof QueryClientsRecord;
};

export const OuterProvider: React.FC<React.PropsWithChildren<Props>> = ({
	children,
	getQueryClientsRecord,
	initialQueryClientKey,
}) => {
	// We're doing useState instead of useMemo
	// Because we don't want to rerender Wrap on every queryClient change
	// oxlint-disable-next-line react/hook-use-state
	const queryClientsState = React.useState<QueryClientsRecord>(
		getQueryClientsRecord,
	);
	return (
		<QueryClientsContext value={queryClientsState}>
			<QueryProvider queryClientKey={initialQueryClientKey}>
				{children}
			</QueryProvider>
		</QueryClientsContext>
	);
};
