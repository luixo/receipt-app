import type { RegisteredRouter, RouteById } from "@tanstack/react-router";
import type {
	LinkOptions as RawLinkOptions,
	NavigateOptions as RawNavigationOptions,
	ValidateNavigateOptions,
} from "@tanstack/router-core";
import { z } from "zod";

import {
	confirmEmailTokenSchema,
	currencyCodeSchema,
	limitSchema,
	offsetSchema,
	peerIdSchema,
	querySchema,
	receiptsOrderBySchema,
	resetPasswordTokenSchema,
	voidUserTokenSchema,
} from "~app/utils/validation";
import type { TreeRouter } from "~web/entry/router";
import type { FileRoutesById, FileRoutesByTo } from "~web/entry/routeTree.gen";

declare module "@react-types/shared" {
	// oxlint-disable-next-line typescript/consistent-type-definitions
	interface RouterConfig {
		routerOptions: ValidateNavigateOptions;
	}
}

export type RouteId = keyof FileRoutesById;
export type RouteTo = keyof FileRoutesByTo;
type PathParams<K extends RouteId> = RouteById<
	RegisteredRouter["routeTree"],
	K
>["types"]["allParams"];
export type OutputRouteSearchParams<K extends RouteId> =
	FileRoutesById[K]["types"]["searchSchema"];
type InputRouteSearchParams<K extends RouteId> =
	FileRoutesById[K]["types"]["searchSchemaInput"];

export type SearchParamStateByRoute<
	K extends RouteId,
	P extends keyof OutputRouteSearchParams<K>,
> = [
	OutputRouteSearchParams<K>[P],
	(
		setStateAction:
			| InputRouteSearchParams<K>[P]
			| ((
					prevState: OutputRouteSearchParams<K>[P],
			  ) => InputRouteSearchParams<K>[P]),
		options?: RawNavigationOptions<TreeRouter, "/">,
	) => void,
];
export type SearchParamState<
	K extends RouteId,
	P extends keyof OutputRouteSearchParams<K>,
> = SearchParamStateByRoute<K, P>;

export type SearchParamStateDefaulted<
	K extends RouteId,
	P extends keyof OutputRouteSearchParams<K>,
> = [NonNullable<SearchParamState<K, P>[0]>, SearchParamState<K, P>[1]];

export type NavigationOptions<K extends RouteTo> = Omit<
	RawNavigationOptions<TreeRouter, "/", K>,
	"from" | "href" | "hash"
> & { hash?: string };

export type LinkOptions<K extends RouteTo> = Omit<
	RawLinkOptions<TreeRouter, "/", K>,
	"from" | "href"
>;

export type RouterHooks = {
	useNavigate: () => <K extends RouteTo>(
		options: Omit<RawNavigationOptions<TreeRouter, "/", K>, "from" | "href">,
	) => void;
	useParams: <K extends RouteId>(routeKey: K) => PathParams<K>;
	usePush: () => (url: string) => void;
	usePathname: () => string;
	useSearchParams: <K extends RouteId>(key: K) => OutputRouteSearchParams<K>;
	useUpdateSearchParam: <K extends RouteId>(
		key: K,
	) => <P extends keyof OutputRouteSearchParams<K>>(
		param: P,
	) => SearchParamStateByRoute<K, P>[1];
};

export const searchParamsMapping = {
	__root__: z.object({
		debug: z.coerce.boolean().default(false).catch(false),
		theme: z.literal("tune").optional().catch(undefined),
		redirect: z.string().default("").catch(""),
		bot: z.literal("telegram").optional().catch(undefined),
	}),
	"/_public/void-user": z.object({
		token: voidUserTokenSchema.optional().catch(undefined),
	}),
	"/_public/reset-password": z.object({
		token: resetPasswordTokenSchema.optional().catch(undefined),
	}),
	"/_public/confirm-email": z.object({
		token: confirmEmailTokenSchema.optional().catch(undefined),
	}),
	"/_protected/peers/": z.object({
		limit: limitSchema.optional().catch(undefined),
		offset: offsetSchema.default(0).catch(0),
	}),
	"/_protected/receipts/": z.object({
		sort: receiptsOrderBySchema.default("date-desc").catch("date-desc"),
		filters: z
			.strictObject({
				ownedByMe: z.boolean().optional().catch(undefined),
				query: querySchema.optional().catch(undefined),
			})
			.default({})
			.catch({}),
		limit: limitSchema.optional().catch(undefined),
		offset: offsetSchema.default(0).catch(0),
	}),
	"/_protected/debts/transfer": z.object({
		to: peerIdSchema.optional().catch(undefined),
		from: peerIdSchema.optional().catch(undefined),
	}),
	"/_protected/debts/": z.object({
		limit: limitSchema.optional().catch(undefined),
		offset: offsetSchema.default(0).catch(0),
	}),
	"/_protected/debts/peer/$id/": z.object({
		limit: limitSchema.optional().catch(undefined),
		offset: offsetSchema.default(0).catch(0),
	}),
	"/_protected/debts/add": z.object({
		peerId: peerIdSchema.optional().catch(undefined),
	}),
	"/_protected/debts/peer/$id/exchange/all": z.object({
		from: currencyCodeSchema.optional().catch(undefined),
	}),
} satisfies Partial<Record<RouteId, z.ZodType>>;
