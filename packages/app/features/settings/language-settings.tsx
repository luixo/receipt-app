import React from "react";

import { useTranslation } from "react-i18next";
import { entries } from "remeda";

import type { Language } from "~app/utils/i18n-data";
import { useStoreValue } from "~app/utils/store-data";
import { LANGUAGE_STORE_NAME } from "~app/utils/store/language";
import { Select } from "~components/select";
import { Text } from "~components/text";
import { View } from "~components/view";

const LANGUAGE_TEXT: Record<Language, string> = {
	en: "English",
	ru: "Русский",
};

export const LanguageSettings: React.FC = () => {
	const [, setLanguage] = useStoreValue(LANGUAGE_STORE_NAME);
	const { i18n, t } = useTranslation("settings");
	const currentLanguage = i18n.language as Language;
	const onChange = React.useCallback(
		async (nextLanguage: Language) => {
			if (nextLanguage === currentLanguage) {
				return;
			}
			await setLanguage(nextLanguage);
			await i18n.changeLanguage(nextLanguage);
		},
		[currentLanguage, i18n, setLanguage],
	);
	return (
		<View className="flex-row items-center gap-md">
			<Text className="text-xl">{t("languages.header")}</Text>
			<Select
				items={entries(LANGUAGE_TEXT).map(([language, text]) => ({
					language,
					text,
				}))}
				label={t("languages.dropdown.label")}
				placeholder={t("languages.dropdown.placeholder")}
				renderValue={(values) => values.map((value) => value.text).join(", ")}
				selectedKeys={[currentLanguage]}
				onSelectionChange={(key) => {
					// oxlint-disable-next-line typescript/no-non-null-assertion
					void onChange(key[0]!);
				}}
				getKey={({ language }) => language}
			>
				{({ language, text }) => (
					<Text
						className={language === currentLanguage ? "font-bold" : undefined}
					>
						{text}
					</Text>
				)}
			</Select>
		</View>
	);
};
