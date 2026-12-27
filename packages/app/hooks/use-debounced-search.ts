import React from "react";

import { useDebouncer } from "@tanstack/react-pacer";

export const useDebouncedSearch = (
	query: string,
	onChange: (value: string) => void,
	wait: number,
) => {
	const [search, setSearch] = React.useState(query);
	const [previousQuery, setPreviousQuery] = React.useState(query);
	const { maybeExecute, cancel } = useDebouncer(onChange, { wait });

	// Back/Forward must win over an edit that hasn't reached the URL yet.
	if (previousQuery !== query) {
		setPreviousQuery(query);
		setSearch(query);
	}

	React.useEffect(() => {
		if (search === query) {
			cancel();
		} else {
			maybeExecute(search);
		}
	}, [search, query, maybeExecute, cancel]);

	return [search, setSearch] as const;
};
