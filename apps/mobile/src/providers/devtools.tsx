import React from "react";
import { Platform } from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import * as ExpoDevice from "expo-device";
import * as SecureStore from "expo-secure-store";
import { useSyncQueriesExternal } from "react-query-external-sync";

import { useTRPC } from "~app/utils/trpc";

const intlCheck =
	process.env.NODE_ENV === "development"
		? import("~mobile/utils/intl-check")
		: undefined;

export const DevToolsProvider: React.FC<React.PropsWithChildren<object>> = ({
	children,
}) => {
	const queryClient = useQueryClient();
	const trpc = useTRPC();
	React.useEffect(() => {
		void intlCheck?.then(({ registerIntlCheck }) =>
			registerIntlCheck(
				() =>
					queryClient.getQueryData(
						trpc.currency.getList.queryOptions().queryKey,
					)?.items,
			),
		);
	}, [queryClient, trpc]);
	const nodeEnv = process.env.NODE_ENV as string | undefined;
	useSyncQueriesExternal({
		queryClient,
		socketURL: "http://localhost:42831",
		deviceName: Platform.OS,
		platform: Platform.OS,
		deviceId: Platform.OS,
		isDevice: ExpoDevice.isDevice,
		extraDeviceInfo: {
			appVersion: "1.0.0",
		},
		enableLogs: false,
		envVariables: nodeEnv ? { NODE_ENV: nodeEnv } : undefined,
		asyncStorage: AsyncStorage,
		secureStorage: SecureStore,
		secureStorageKeys: [
			"userToken",
			"refreshToken",
			"biometricKey",
			"deviceId",
		],
	});
	return <>{children}</>;
};
