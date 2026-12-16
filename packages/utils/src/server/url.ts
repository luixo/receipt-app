import {
	defaultStringifySearch,
	hasMissingPathParams,
	interpolatePath,
	parseSegments,
} from "@tanstack/router-core";

import type { NavigationOptions, RouteTo } from "~app/utils/navigation";

export const buildUrl = <K extends RouteTo>({
	to,
	params = {},
	search,
	hash,
}: NavigationOptions<K>) => {
	const path = to ?? "/";
	const segments = parseSegments(false, { fullPath: path }, 0);
	const values = params === true ? {} : params;
	if (hasMissingPathParams(segments, values)) {
		throw new TypeError(`Missing path params for ${path}`);
	}
	const interpolatedPath = interpolatePath(path, segments, values);
	return `${interpolatedPath}${defaultStringifySearch(search ?? {})}${hash ?? ""}`;
};
