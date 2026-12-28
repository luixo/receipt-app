import React from "react";

import type {
	InputRouteSearchParams,
	OutputRouteSearchParams,
	RouteId,
	SearchParamStateByRoute,
} from "~app/utils/navigation";

import { routerHooks } from "./router";

export const { useNavigate, usePush, usePathname, useSearchParams } =
	routerHooks;
const { useParams: useRouteParams, useUpdateSearchParam } = routerHooks;

export const getPathHooks = <K extends RouteId>(key: K) => {
	const useQueryState = <P extends keyof OutputRouteSearchParams<K>>(
		param: P,
		alsoSet?: InputRouteSearchParams<K>,
	) => {
		const searchParams = useSearchParams(key);
		const getUpdateSearchParam = useUpdateSearchParam(key);
		const setValue = getUpdateSearchParam(param, alsoSet);
		return React.useMemo(
			() => [searchParams[param], setValue] as SearchParamStateByRoute<K, P>,
			[param, searchParams, setValue],
		);
	};
	const useDefaultedQueryState = <
		P extends keyof OutputRouteSearchParams<K>,
		V extends OutputRouteSearchParams<K>[P],
	>(
		param: P,
		defaultValue: V,
	) => {
		const [value, setValue] = useQueryState(param);
		return [value === undefined ? defaultValue : value, setValue] as [
			V,
			SearchParamStateByRoute<K, P>[1],
		];
	};
	const useParams = () => useRouteParams(key);
	return { useQueryState, useDefaultedQueryState, useParams };
};
