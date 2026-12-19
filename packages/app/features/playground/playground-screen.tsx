import React from "react";

import { useTranslation } from "react-i18next";
import { capitalize, keys } from "remeda";

import { ColorModeSwitch } from "~app/components/color-mode-switch";
import { Tabs } from "~components/tabs";
import { Text } from "~components/text";
import { View } from "~components/view";

import { ButtonShowcase } from "./button-showcase";
import { ColorsShowcase } from "./colors-showcase";
import type { ShowcaseTab } from "./consts";
import { DialogShowcase } from "./dialog-showcase";
import { IconsShowcase } from "./icons-showcase";
import { InputsShowcase } from "./inputs-showcase";
import { LinksShowcase } from "./links-showcase";
import { MiscShowcase } from "./misc-showcase";
import { NumbersShowcase } from "./numbers-showcase";
import { SkeletonShowcase } from "./skeleton-showcase";
import { TextShowcase } from "./text-showcase";
import { TogglesShowcase } from "./toggles-showcase";
import { UserShowcase } from "./user-showcase";

const showcases: Record<ShowcaseTab, React.ComponentType> = {
	buttons: ButtonShowcase,
	user: UserShowcase,
	links: LinksShowcase,
	inputs: InputsShowcase,
	numbers: NumbersShowcase,
	dialog: DialogShowcase,
	skeleton: SkeletonShowcase,
	toggles: TogglesShowcase,
	text: TextShowcase,
	colors: ColorsShowcase,
	icons: IconsShowcase,
	misc: MiscShowcase,
};

export const PlaygroundScreen = () => {
	const { t } = useTranslation();
	return (
		<View>
			<View className="sticky top-0 z-10 h-0 self-end">
				<ColorModeSwitch className="absolute top-2 right-2" />
			</View>
			<View className="gap-4 p-4">
				<Text variant="h1">{t("titles.index")}</Text>
				<Tabs tabs={keys(showcases)} getTitle={capitalize}>
					{(tab) => {
						const Showcase = showcases[tab];
						return <Showcase />;
					}}
				</Tabs>
			</View>
		</View>
	);
};
