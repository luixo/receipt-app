import type React from "react";

import { AppVersionContext } from "~app/contexts/app-version-context";
import { LinksContext } from "~app/contexts/links-context";
import type { LinksContextType } from "~app/contexts/links-context";
import type { NavigationContextType } from "~app/contexts/navigation-context";
import { NavigationContext } from "~app/contexts/navigation-context";
import type { StoreAdapter } from "~app/utils/store-data";
import { StoredDataProvider } from "~app/utils/store-data";

import { PersisterProvider } from "./persist-client";
import type { Props as PersisterProps } from "./persist-client";
import { QueryProviderWithPretend } from "./query-with-pretend";
import { ShimsProvider } from "./shims";
import { ThemeProvider } from "./theme";

type Props = {
	storeContext: StoreAdapter;
	storage: PersisterProps["storage"];
	linksContext: LinksContextType;
	navigationContext: NavigationContextType;
	applyColorMode: React.ComponentProps<typeof ThemeProvider>["applyColorMode"];
	DevToolsProvider: React.ComponentType<React.PropsWithChildren>;
	ToastProvider: React.ComponentType<React.PropsWithChildren>;
	appVersion: string;
};

export const InnerProvider: React.FC<React.PropsWithChildren<Props>> = ({
	children,
	storeContext,
	storage,
	linksContext,
	navigationContext,
	DevToolsProvider,
	ToastProvider,
	applyColorMode,
	appVersion,
}) => (
	<AppVersionContext value={appVersion}>
		<NavigationContext value={navigationContext}>
			<LinksContext value={linksContext}>
				<StoredDataProvider storage={storeContext}>
					<ThemeProvider applyColorMode={applyColorMode}>
						<QueryProviderWithPretend>
							<ShimsProvider>
								<PersisterProvider storage={storage}>
									<DevToolsProvider>
										<ToastProvider>{children}</ToastProvider>
									</DevToolsProvider>
								</PersisterProvider>
							</ShimsProvider>
						</QueryProviderWithPretend>
					</ThemeProvider>
				</StoredDataProvider>
			</LinksContext>
		</NavigationContext>
	</AppVersionContext>
);
