import React from "react";

import { useTranslation } from "react-i18next";
import { capitalize } from "remeda";

import { ColorModeSwitch } from "~app/components/color-mode-switch";
import { Tabs } from "~components/tabs";
import { Text } from "~components/text";
import { View } from "~components/view";

import { ButtonShowcase } from "./button-showcase";
import { DialogShowcase } from "./dialog-showcase";
import { InputsShowcase } from "./inputs-showcase";
import { LinksShowcase } from "./links-showcase";
import { MiscShowcase } from "./misc-showcase";
import type { ShowcaseType } from "./showcases";
import { SkeletonShowcase } from "./skeleton-showcase";
import { TextShowcase } from "./text-showcase";
import { TogglesShowcase } from "./toggles-showcase";
import { UserShowcase } from "./user-showcase";

const showcases: Record<ShowcaseType, React.ComponentType> = {
	buttons: ButtonShowcase,
	user: UserShowcase,
	links: LinksShowcase,
	inputs: InputsShowcase,
	dialog: DialogShowcase,
	skeleton: SkeletonShowcase,
	toggles: TogglesShowcase,
	text: TextShowcase,
	misc: MiscShowcase,
} as const;

export const PlaygroundScreen = () => {
	const { t } = useTranslation();
	return (
		<View>
			<View className="sticky top-0 z-10 h-0 self-end">
				<ColorModeSwitch className="absolute top-2 right-2" />
			</View>
			<View className="gap-4 p-4">
				<Text variant="h1">{t("titles.index")}</Text>
				<Tabs
					tabs={[
						"buttons",
						"user",
						"links",
						"inputs",
						"dialog",
						"skeleton",
						"toggles",
						"text",
						"misc",
					]}
					getTitle={capitalize}
				>
					{(tab) => {
						const Showcase = showcases[tab];
						return <Showcase />;
					}}
				</Tabs>
			</View>
		</View>
	);
};
