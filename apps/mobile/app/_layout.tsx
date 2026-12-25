import React from "react";

import * as Sentry from "@sentry/react-native";
import { nativeBuildVersion } from "expo-application";
import { getLocales } from "expo-localization";
import type { ErrorBoundaryProps } from "expo-router";
import { fetch } from "expo/fetch";
import { HeroUINativeProvider } from "heroui-native/provider";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaListener } from "react-native-safe-area-context";
import { isNonNullish } from "remeda";
import { Uniwind } from "uniwind";

import { ErrorMessage } from "~app/components/error-message";
import type { LinksContextType } from "~app/contexts/links-context";
import { LinksContext } from "~app/contexts/links-context";
import {
	SELF_QUERY_CLIENT_KEY,
	getQueryClient,
} from "~app/contexts/query-clients-context";
import { InnerProvider } from "~app/providers/inner";
import { OuterProvider } from "~app/providers/outer";
import { createI18nContext } from "~app/utils/i18n";
import { baseLanguage, isLanguage } from "~app/utils/i18n-data";
import { ToastProvider } from "~components/toast";
import { View } from "~components/view";
import { RegionalFormatsSync } from "~mobile/components/regional-formats-sync";
import { SplashScreenManager } from "~mobile/components/splash-screen-manager";
import { Stack } from "~mobile/components/stack";
import { useBaseUrl } from "~mobile/hooks/use-base-url";
import { DevToolsProvider } from "~mobile/providers/devtools";
import { resources } from "~mobile/utils/i18n";
import { captureSentryError } from "~mobile/utils/sentry";
import { storage } from "~mobile/utils/storage";
import { storeContext } from "~mobile/utils/store";
import "~mobile/app.css";

const ComponentSettingsProvider: React.FC<React.PropsWithChildren> = ({
	children,
}) => {
	const config = React.useMemo(
		() => ({
			devInfo: { stylingPrinciples: false },
			isRTL: getLocales()[0].textDirection === "rtl",
			textInputProps: {
				allowFontScaling: true,
				maxFontSizeMultiplier: 1.5,
			},
		}),
		[],
	);
	return (
		<HeroUINativeProvider config={config}>{children}</HeroUINativeProvider>
	);
};

export const ErrorBoundary: React.FC<ErrorBoundaryProps> = ({
	error,
	retry,
}) => (
	<ComponentSettingsProvider>
		<View className="flex size-full items-center justify-center">
			<ErrorMessage
				title="Global error"
				message={error.message}
				button={{
					text: "Reset",
					onPress: () => {
						void retry();
					},
				}}
			/>
		</View>
	</ComponentSettingsProvider>
);

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN as string | undefined;
if (sentryDsn) {
	Sentry.init({
		dsn: sentryDsn,
		// Adds more context data to events (IP address, cookies, user, etc.)
		// For more information, visit: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
		sendDefaultPii: true,
		// Set tracesSampleRate to 1.0 to capture 100% of transactions for tracing.
		// We recommend adjusting this value in production.
		// Learn more at
		// https://docs.sentry.io/platforms/react-native/configuration/options/#traces-sample-rate
		tracesSampleRate: 1,
		// Record session replays for 100% of errors and 10% of sessions
		replaysOnErrorSampleRate: 1,
		replaysSessionSampleRate: 0.1,
		integrations: [Sentry.mobileReplayIntegration()],
	});
}

const getMobileQueryClientsRecord = () => ({
	[SELF_QUERY_CLIENT_KEY]: getQueryClient(),
});

const language =
	getLocales()
		.map((locale) => locale.languageCode)
		.filter(isNonNullish)
		.find(isLanguage) ?? baseLanguage;
const i18nContext = createI18nContext();
const translationsPromise = i18nContext
	.initialize(language)
	.then(() => i18nContext.loadResources({ language, data: resources }));

const ClientProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
	React.use(translationsPromise);
	const appVersion = nativeBuildVersion ?? "unknown";
	const baseUrl = useBaseUrl();
	const baseLinksContext = React.use(LinksContext);
	const linksContext = React.useMemo<LinksContextType>(
		() => ({
			searchParams: {},
			url: `${baseUrl}${baseLinksContext.url}`,
			fetch,
			useBatch: true,
			source: "native",
			captureError: captureSentryError,
			headers: {
				"x-app-version": appVersion,
			},
		}),
		[baseLinksContext.url, baseUrl, appVersion],
	);
	return (
		<OuterProvider
			getQueryClientsRecord={getMobileQueryClientsRecord}
			initialQueryClientKey={SELF_QUERY_CLIENT_KEY}
		>
			<ComponentSettingsProvider>
				<InnerProvider
					storeContext={storeContext}
					storage={storage}
					linksContext={linksContext}
					DevToolsProvider={DevToolsProvider}
					ToastProvider={ToastProvider}
					applyColorMode={(colorMode) => Uniwind.setTheme(colorMode)}
					appVersion={appVersion}
				>
					<RegionalFormatsSync />
					<SplashScreenManager timeout={2000} />
					{children}
				</InnerProvider>
			</ComponentSettingsProvider>
		</OuterProvider>
	);
};

const App: React.FC = () => (
	<GestureHandlerRootView>
		<React.Suspense fallback={null}>
			<i18nContext.Provider>
				<ClientProvider>
					<SafeAreaListener
						onChange={({ insets }) => Uniwind.updateInsets(insets)}
					>
						<View className="flex-1 bg-background p-safe text-foreground">
							<Stack />
						</View>
					</SafeAreaListener>
				</ClientProvider>
			</i18nContext.Provider>
		</React.Suspense>
	</GestureHandlerRootView>
);

export default Sentry.wrap(App);
