import type { SearchMiddleware } from "@tanstack/react-router";
import { stripSearchParams } from "@tanstack/react-router";
import type { ValidateNavigateOptions } from "@tanstack/router-core";
import { mapValues, omitBy } from "remeda";
import { z } from "zod";

import { searchParamsMapping } from "~app/utils/navigation";

declare module "@react-types/shared" {
	// oxlint-disable-next-line typescript/consistent-type-definitions
	interface RouterConfig {
		routerOptions: ValidateNavigateOptions;
	}
}

export const searchParamsWithDefaults = <
	K extends keyof typeof searchParamsMapping,
>(
	key: K,
) => {
	const schema = searchParamsMapping[key];
	const defaultValues = mapValues(
		omitBy(schema.shape, (value) => !(value instanceof z.ZodCatch)),
		(value) =>
			value instanceof z.ZodCatch
				? value.def.catchValue({
						/* oxlint-disable typescript/no-deprecated */
						error: { issues: [] },
						input: undefined,
						/* oxlint-enable typescript/no-deprecated */
						value: undefined,
						issues: [],
					})
				: undefined,
	);
	return {
		validateSearch: schema,
		search: {
			middlewares: [
				// Apparently, the type inference is different in linter and typescript compiler
				// Any is needed because we don't use search middleware functions
				// oxlint-disable-next-line typescript/no-unnecessary-type-assertion typescript/no-explicit-any
				stripSearchParams(defaultValues) as SearchMiddleware<any>,
			],
		},
	};
};
