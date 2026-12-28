import React from "react";

import { useDebouncer } from "@tanstack/react-pacer";

import { querySchema } from "~app/utils/validation";

export const useDebouncedSearch = (
	query: string | undefined,
	onChange: (value: string | undefined) => void,
	wait: number,
) => {
	const [search, setSearch] = React.useState(query ?? "");
	const [previousQuery, setPreviousQuery] = React.useState(query);
	const [submittedQuery, setSubmittedQuery] = React.useState(query);
	const { maybeExecute, cancel } = useDebouncer(
		(value: string | undefined) => {
			setSubmittedQuery(value);
			onChange(value);
		},
		{ wait },
	);

	// Only Back/Forward should replace the draft when the URL changes.
	if (previousQuery !== query) {
		setPreviousQuery(query);
		if (submittedQuery !== query) {
			setSubmittedQuery(query);
			setSearch(query ?? "");
		}
	}

	React.useEffect(() => {
		const nextQuery = querySchema.safeParse(search).data;
		if (nextQuery === query) {
			cancel();
		} else {
			maybeExecute(nextQuery);
		}
	}, [search, query, maybeExecute, cancel]);

	return [search, setSearch] as const;
};
