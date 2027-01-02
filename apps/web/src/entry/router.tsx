import React from "react";

import { setupI18nTanstackIntegration } from "@oxiul/i18n/tanstack";
import type {
	ErrorRouteComponent,
	NotFoundRouteComponent,
} from "@tanstack/react-router";
import {
	createRouter as createTanStackRouter,
	useRouter,
} from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookies, getRequest } from "@tanstack/react-start/server";
import { useTranslation } from "react-i18next";
import { fromEntries, isNonNullish } from "remeda";

import { ErrorComponent } from "~app/components/suspense-wrapper";
import { LinksContext } from "~app/contexts/links-context";
import {
	SELF_QUERY_CLIENT_KEY,
	getQueryClient,
} from "~app/contexts/query-clients-context";
import { OuterProvider } from "~app/providers/outer";
import { configureI18nContext } from "~app/utils/i18n";
import { i18nDomain } from "~app/utils/i18n-data";
import { LANGUAGE_STORE_NAME } from "~app/utils/store/language";
import { PRETEND_USER_STORE_NAME } from "~app/utils/store/pretend-user";
import { Spinner } from "~components/spinner";
import { Text } from "~components/text";
import { View } from "~components/view";
import { apiCookieNames } from "~utils/mocks";
import { transformer } from "~utils/transformer";
import type { ExternalRouterContext } from "~web/pages/__root";
import { decodeCookie } from "~web/utils/cookies";
import { getLocalePath } from "~web/utils/i18n";
import { HydrationBoundary } from "~web/utils/ssr";
import { getInitialStoreValues } from "~web/utils/store";
import { getServerHostUrl } from "~web/utils/url";

import { routeTree } from "./routeTree.gen";

const NotFoundComponent: NotFoundRouteComponent = () => {
	const { t } = useTranslation("default");
	return (
		<View>
			<Text>{t("misc.notFound")}</Text>
		</View>
	);
};

const RootErrorComponent: ErrorRouteComponent = ({ error, reset }) => {
	const router = useRouter();
	const { captureError } = React.use(LinksContext);
	React.useEffect(() => {
		captureError(error instanceof Error ? error : new Error(String(error)));
	}, [captureError, error]);
	const resetInvalidate = React.useCallback(() => {
		reset();
		void router.invalidate();
	}, [reset, router]);
	return <ErrorComponent error={error} reset={resetInvalidate} />;
};

const getUniversalRequest = createIsomorphicFn()
	.server(() => getRequest())
	.client(() => null);

const getExternalContext = createIsomorphicFn()
	.server(() => {
		const cookies = getCookies();
		const initialValues = getInitialStoreValues(
			cookies,
			getRequest().headers.get("accept-language") ?? "",
		);
		return {
			initialValues,
			isTest: Boolean(cookies[apiCookieNames.controllerId]),
		} satisfies ExternalRouterContext;
	})
	.client(async () => {
		const cookiesList = await window.cookieStore.getAll();
		const cookies = fromEntries(
			cookiesList
				.map(({ name, value }) =>
					name && value ? ([name, decodeCookie(value)] as const) : undefined,
				)
				.filter(isNonNullish),
		);
		return {
			initialValues: getInitialStoreValues(cookies, navigator.language),
			isTest: Boolean(cookies[apiCookieNames.controllerId]),
		} satisfies ExternalRouterContext;
	});

export const getRouter = async () => {
	const externalContext = await getExternalContext();
	const request = getUniversalRequest();
	const queryClient = getQueryClient();
	const { applyI18nContext, i18nContext } = setupI18nTanstackIntegration({
		domain: i18nDomain,
		cookieName: LANGUAGE_STORE_NAME,
		backend: { getLocalePath },
	});
	configureI18nContext(i18nContext);
	const router = createTanStackRouter({
		routeTree,
		context: {
			...externalContext,
			request,
			baseUrl: request ? getServerHostUrl(request) : "",
			i18nContext,
			queryClient,
			nowTimestamp: Temporal.Now.zonedDateTimeISO().toString(),
		},
		defaultNotFoundComponent: NotFoundComponent,
		defaultErrorComponent: RootErrorComponent,
		defaultPendingComponent: Spinner,
		// Don't rerun loaders on the client
		defaultStaleTime: Infinity,
		defaultPreloadStaleTime: 0,
		Wrap: ({ children }) => {
			const pretendEmail =
				externalContext.initialValues[PRETEND_USER_STORE_NAME].email;
			return (
				<OuterProvider
					getQueryClientsRecord={React.useCallback(
						() =>
							pretendEmail
								? {
										[pretendEmail]: queryClient,
										[SELF_QUERY_CLIENT_KEY]: getQueryClient(),
									}
								: {
										[SELF_QUERY_CLIENT_KEY]: queryClient,
									},
						[pretendEmail],
					)}
					initialQueryClientKey={pretendEmail || SELF_QUERY_CLIENT_KEY}
				>
					{children}
				</OuterProvider>
			);
		},
		InnerWrap: ({ children }) => (
			<HydrationBoundary>{children}</HydrationBoundary>
		),
	});
	await applyI18nContext(router);
	setupRouterSsrQueryIntegration({
		router,
		queryClient,
		dehydrateOptions: {
			serializeData: transformer.serialize,
			shouldRedactErrors: () => import.meta.env.MODE !== "test",
		},
		hydrateOptions: {
			defaultOptions: {
				deserializeData: transformer.deserialize,
			},
		},
		wrapQueryClient: false,
	});
	return router;
};

export type TreeRouter = Awaited<ReturnType<typeof getRouter>>;

declare module "@tanstack/react-router" {
	// oxlint-disable-next-line typescript/consistent-type-definitions
	interface Register {
		router: TreeRouter;
	}
}
