import { useTranslation } from "react-i18next";

import { AppVersion } from "~app/components/app-version";
import { ColorModeSwitch } from "~app/components/color-mode-switch";
import { PageHeader } from "~app/components/page-header";
import { useStoreValue } from "~app/utils/store-data";
import { LIMIT_STORE_NAME } from "~app/utils/store/limit";
import { Divider } from "~components/divider";
import { Text } from "~components/text";
import { View } from "~components/view";

import { LanguageSettings } from "./language-settings";
import { LimitOption } from "./limit-options";
import { ManualAcceptDebtsOption } from "./manual-accept-debts-option";
import { RefreshSettings } from "./refresh-settings";
import { ShowResolvedDebtsOption } from "./show-resolved-debts-option";

export const SettingsScreen = () => {
	const { t } = useTranslation("settings");
	const [defaultLimit, setDefaultLimit] = useStoreValue(LIMIT_STORE_NAME);
	return (
		<>
			<PageHeader>{t("header")}</PageHeader>
			<LanguageSettings />
			<Divider />
			<View className="flex-row items-center gap-md">
				<Text className="text-xl">{t("colorMode.header")}</Text>
				<ColorModeSwitch />
			</View>
			<Divider />
			<View className="flex-row gap-xs">
				<Text>{t("showResolvedDebts.header")}</Text>
				<ShowResolvedDebtsOption />
			</View>
			<View className="flex-row gap-xs">
				<Text>{t("manuallyAcceptDebts.header")}</Text>
				<ManualAcceptDebtsOption />
			</View>
			<View className="flex gap-xs">
				<Text>{t("defaultLimit.header")}</Text>
				<LimitOption
					limit={defaultLimit}
					onChange={(limit) => {
						void setDefaultLimit(limit);
					}}
				/>
			</View>
			<Divider />
			<RefreshSettings />
			<View className="absolute right-0 bottom-0 translate-y-full py-inset-xs">
				<AppVersion
					textProps={{ variant: "body-sm", className: "text-default" }}
				/>
			</View>
		</>
	);
};
