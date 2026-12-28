import React from "react";

import type { RegisteredRouter } from "@tanstack/react-router";
import {
	useNavigate,
	useParams,
	useRouter,
	useRouterState,
	useSearch,
} from "@tanstack/react-router";

import type {
	OutputRouteSearchParams,
	RouteId,
	RouterHooks,
} from "~app/utils/navigation";
import { updateSetStateAction } from "~utils/react";

export const routerHooks: RouterHooks = {
	useNavigate: () => {
		const navigate = useNavigate();
		return (options) => {
			void navigate(options);
		};
	},
	usePush: () => {
		const router = useRouter();
		return (url) => router.history.push(url);
	},
	useParams: (key) => useParams({ from: key }),
	usePathname: () => useRouterState().location.pathname,
	useSearchParams: <K extends RouteId>(key: K) =>
		useSearch<RegisteredRouter, K>({ from: key }),
	useUpdateSearchParam: <K extends RouteId>() => {
		const navigate = useNavigate();
		return React.useCallback(
			(param, alsoSet) =>
				(setStateAction, options = {}) => {
					void navigate({
						search: (prev) => ({
							...prev,
							...alsoSet,
							[param]: updateSetStateAction(
								setStateAction,
								(prev as OutputRouteSearchParams<K>)[param],
							),
						}),
						to: ".",
						...options,
					});
				},
			[navigate],
		);
	},
};
