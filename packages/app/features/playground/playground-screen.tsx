import type React from "react";

import { keys } from "remeda";

import { ColorModeSwitch } from "~app/components/color-mode-switch";
import { Tabs } from "~components/tabs";
import { Text } from "~components/text";
import { View } from "~components/view";

import { buttons } from "./buttons-showcase";
import { controls } from "./controls-showcase";
import { feedback } from "./feedback-showcase";
import { inputs } from "./inputs-showcase";
import { layout } from "./layout-showcase";
import { navigation } from "./navigation-showcase";
import { overlays } from "./overlays-showcase";
import { people } from "./people-showcase";
import type { Examples, Group, Section, ShowcaseTab } from "./showcases";
import { showcases } from "./showcases";
import { styles } from "./styles-showcase";

const examples: { [T in ShowcaseTab]: Examples<T> } = {
	Buttons: buttons,
	Inputs: inputs,
	Controls: controls,
	Navigation: navigation,
	Overlays: overlays,
	Feedback: feedback,
	Layout: layout,
	People: people,
	Styles: styles,
};

const renderShowcase = <T extends ShowcaseTab>(tab: T) => {
	const renderSection = (name: Section<T>) => {
		const Example: React.ComponentType = examples[tab][name];
		return (
			<View
				key={name}
				testID={`showcase-section-${name}`}
				className="min-w-0 shrink grow basis-64 gap-2"
			>
				<Text variant="h3" className="text-sm font-semibold text-muted">
					{name}
				</Text>
				<Example />
			</View>
		);
	};

	const renderGroup = ({ title, sections }: Group<T>) => (
		<View
			key={title}
			testID={`showcase-group-${title}`}
			className="gap-4 rounded-2xl border border-border p-3 sm:p-4"
		>
			<Text variant="h2" className="text-xl">
				{title}
			</Text>
			<View className="flex-row flex-wrap gap-4">
				{sections.map(renderSection)}
			</View>
		</View>
	);

	return <View className="gap-6">{showcases[tab].map(renderGroup)}</View>;
};

export const PlaygroundScreen = () => (
	<View className="gap-4">
		<View className="flex-row items-center justify-between gap-4">
			<Text variant="h1" className="shrink text-3xl">
				Playground
			</Text>
			<ColorModeSwitch />
		</View>
		<Tabs tabs={keys(showcases)}>{renderShowcase}</Tabs>
	</View>
);
