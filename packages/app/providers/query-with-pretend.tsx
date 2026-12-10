import type React from "react";

import { SELF_QUERY_CLIENT_KEY } from "~app/contexts/query-clients-context";
import { QueryProvider } from "~app/providers/query";
import { TRPCProvider } from "~app/providers/trpc";
import { useStoreValue } from "~app/utils/store-data";
import { PRETEND_USER_STORE_NAME } from "~app/utils/store/pretend-user";

export const QueryProviderWithPretend: React.FC<React.PropsWithChildren> = ({
	children,
}) => {
	const [pretendUser] = useStoreValue(PRETEND_USER_STORE_NAME);
	return (
		<QueryProvider queryClientKey={pretendUser.email || SELF_QUERY_CLIENT_KEY}>
			<TRPCProvider>{children}</TRPCProvider>
		</QueryProvider>
	);
};
