import React from "react";
import { AppRegistry } from "react-native";

import type { I18nContext } from "@oxiul/i18n";
import type { QueryClient } from "@tanstack/react-query";
import { environmentManager } from "@tanstack/react-query";
import {
	HeadContent,
	Outlet,
	Scripts,
	createRootRouteWithContext,
	redirect,
	retainSearchParams,
} from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { useTranslation } from "react-i18next";
import { fromEntries, keys, omit } from "remeda";

import { ColorModeSwitch } from "~app/components/color-mode-switch";
import type { LinksContextType } from "~app/contexts/links-context";
import { LinksContext } from "~app/contexts/links-context";
import { useColorModes } from "~app/hooks/use-color-modes";
import { InnerProvider } from "~app/providers/inner";
import type { StoreValues } from "~app/utils/store-data";
import { useStoreValue } from "~app/utils/store-data";
import {
	THEME_STORE_NAME,
	themeSchema,
	themes,
} from "~app/utils/store/color-modes";
import { Icon } from "~components/icons";
import { ToastProvider } from "~components/toast";
import appCss from "~web/app.css?url";
import { useHydratedMark } from "~web/hooks/use-hydrated-mark";
import { useI18nHelper } from "~web/hooks/use-i18-helper";
import { useStoreLocalSettings } from "~web/hooks/use-local-settings";
import { useQueryClientHelper } from "~web/hooks/use-query-client-helper";
import { useToastHelper } from "~web/hooks/use-toast-helper";
import { DevToolsProvider } from "~web/providers/devtools";
import { getTitle } from "~web/utils/i18n";
import { searchParamsWithDefaults } from "~web/utils/navigation";
import { captureSentryError } from "~web/utils/sentry";
import { storage } from "~web/utils/storage";
import { getStoreContext } from "~web/utils/store";

const GlobalHooksComponent: React.FC = () => {
	useStoreLocalSettings();
	useToastHelper();
	useQueryClientHelper();
	useI18nHelper();
	useHydratedMark();
	return null;
};

type NativeWebAppRegistry = typeof AppRegistry & {
	getApplication: (name: string) => {
		getStyleElement: (
			props: React.ComponentProps<"style">,
		) => React.ReactElement;
	};
};

const getNativeCss = () => {
	AppRegistry.registerComponent("App", () => InnerProvider);
	// see https://github.com/necolas/react-native-web/issues/832#issuecomment-1229676492
	const { getStyleElement } = (
		AppRegistry as NativeWebAppRegistry
	).getApplication("App");
	// SSR and CSR style elements are different because of different environments
	// (e.g. no `window` to detect browser version and add polyfills)
	return getStyleElement({ suppressHydrationWarning: true });
};

const ThemePicker = () => {
	const { t } = useTranslation("default");
	const [theme, setTheme] = useStoreValue(THEME_STORE_NAME);
	const [expanded, setExpanded] = React.useState(false);
	const step = (offset: number) => {
		void setTheme(
			(current) =>
				themes.at((themes.indexOf(current) + offset) % themes.length) ??
				"regular",
		);
	};
	return (
		<fieldset
			data-theme-picker=""
			aria-label={t("theme.label")}
			className="fixed right-inset-xs z-30 flex min-w-0 items-center gap-2xs rounded-lg border border-border bg-overlay p-inset-2xs font-sans text-overlay-foreground shadow-lg"
		>
			{expanded ? (
				<>
					<button
						type="button"
						aria-label={t("theme.previous")}
						onClick={() => step(-1)}
					>
						<Icon name="arrow-left" className="size-icon-sm" />
					</button>
					<select
						aria-label={t("theme.label")}
						value={theme}
						className="min-w-0 cursor-pointer bg-overlay text-sm font-semibold"
						onChange={(event) => {
							void setTheme(themeSchema.parse(event.currentTarget.value));
						}}
					>
						{themes.map((name) => (
							<option key={name} value={name}>
								{t(`theme.${name}`)}
							</option>
						))}
					</select>
					<button
						type="button"
						aria-label={t("theme.next")}
						onClick={() => step(1)}
					>
						<Icon name="arrow-right" className="size-icon-sm" />
					</button>
					<ColorModeSwitch
						testID="theme-picker-mode"
						label={t("theme.toggleMode")}
					/>
				</>
			) : null}
			<button
				type="button"
				aria-expanded={expanded}
				aria-label={expanded ? t("theme.minimize") : t("theme.expand")}
				onClick={() => setExpanded(!expanded)}
			>
				<Icon name={expanded ? "minus" : "settings"} className="size-icon-md" />
			</button>
		</fieldset>
	);
};

const RootDocument: React.FC<React.PropsWithChildren> = ({ children }) => {
	const { isTest } = Route.useLoaderData();
	const [theme] = useStoreValue(THEME_STORE_NAME);
	const {
		selected: [selectedColorMode],
		system: [systemColorMode],
	} = useColorModes();
	const colorMode = selectedColorMode || systemColorMode;
	return (
		<html
			lang="en"
			className={colorMode}
			data-skin={theme === "regular" ? undefined : theme}
			data-reduce-motion={isTest || undefined}
		>
			<head>
				{getNativeCss()}
				<link rel="icon" href="/favicon.svg" />
				<link rel="stylesheet" href={appCss} />
				<HeadContent />
			</head>
			<body className="flex-col">
				<ThemePicker />
				<main className="font-sans">{children}</main>
				<Scripts />
			</body>
		</html>
	);
};

// We want headers to only exist on server-side so we don't pass them in the context
const getHeaders = createIsomorphicFn()
	.server(() => fromEntries([...getRequestHeaders().entries()]))
	.client(() => undefined);

const RootComponent = () => {
	const data = Route.useLoaderData();
	const baseLinksContext = React.use(LinksContext);
	const searchParams = Route.useSearch();

	const linksContext = React.useMemo<LinksContextType>(() => {
		const headers = getHeaders();
		const isServer = environmentManager.isServer();
		return {
			debug: searchParams.debug,
			url:
				data.baseUrl && isServer
					? new URL(baseLinksContext.url, data.baseUrl).toString()
					: baseLinksContext.url,
			// Don't batch requests when in tests - to evaluate pending / error states separately
			useBatch: !data.isTest,
			source: isServer ? "ssr" : "csr",
			captureError: captureSentryError,
			headers,
		};
	}, [baseLinksContext.url, searchParams.debug, data]);
	const storeContext = React.useMemo(
		() =>
			getStoreContext(
				Temporal.ZonedDateTime.from(data.nowTimestamp),
				data.initialValues,
			),
		[data.initialValues, data.nowTimestamp],
	);
	return (
		<InnerProvider
			linksContext={linksContext}
			storeContext={storeContext}
			storage={storage}
			DevToolsProvider={DevToolsProvider}
			ToastProvider={ToastProvider}
			applyColorMode={(colorMode) => {
				const html = document.querySelector("html");
				if (!html) {
					return;
				}
				html.dataset.theme = colorMode;
				html.classList.add(colorMode);
				html.classList.remove(colorMode === "dark" ? "light" : "dark");
			}}
			appVersion={import.meta.env.VITE_COMMIT_SHA ?? "unknown"}
		>
			<RootDocument>
				<div className="h-full">
					<Outlet />
					<GlobalHooksComponent />
				</div>
			</RootDocument>
		</InnerProvider>
	);
};

type EphemeralContext = {
	request: Request | null;
	queryClient: QueryClient;
	i18nContext: I18nContext;
};
const EPHEMERAL_CONTEXT_KEYS: Record<keyof EphemeralContext, true> = {
	request: true,
	queryClient: true,
	i18nContext: true,
};

export type RouterContext = {
	baseUrl: string;
	nowTimestamp: string;
	initialValues: StoreValues;
	isTest: boolean;
} & EphemeralContext;

export type ExternalRouterContext = Pick<
	RouterContext,
	"initialValues" | "isTest"
>;

const rootParamsOptions = searchParamsWithDefaults("__root__");
export const Route = createRootRouteWithContext<RouterContext>()({
	component: RootComponent,
	staleTime: Infinity,
	beforeLoad: ({ search, matches }) => {
		if (!search.bot) {
			return;
		}
		const isBotPage = matches.some(
			({ fullPath }) => fullPath === "/bot" || fullPath === "/login",
		);
		if (!isBotPage) {
			// oxlint-disable-next-line typescript/only-throw-error
			throw redirect({ to: "/bot", search });
		}
	},
	loader: async (ctx) => {
		await ctx.context.i18nContext.loadNamespaces("default");
		return omit(ctx.context, keys(EPHEMERAL_CONTEXT_KEYS));
	},
	...rootParamsOptions,
	search: {
		middlewares: [
			...rootParamsOptions.search.middlewares,
			retainSearchParams(["debug", "bot"]),
		],
	},
	head: ({ match }) => {
		const title = getTitle(match.context.i18nContext, "index");
		return {
			meta: [
				// oxlint-disable-next-line unicorn/text-encoding-identifier-case
				{ charSet: "utf-8" },
				{
					name: "viewport",
					content: "width=device-width, initial-scale=1, maximum-scale=1",
				},
				{ title },
				{ name: "description", description: title },
			],
		};
	},
});
