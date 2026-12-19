import { ColorSwatch } from "~components/color-swatch";
import { Text } from "~components/text";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

const colors = [
	["Default", "--default"],
	["Accent", "--accent"],
	["Surface secondary", "--surface-secondary"],
	["Success", "--success"],
	["Warning", "--warning"],
	["Danger", "--danger"],
	["Credit", "--color-credit"],
	["Debit", "--color-debit"],
] as const;

export const ColorsShowcase = () => (
	<Group title="Colors">
		<Section title="Background and foreground">
			<View className="flex-row flex-wrap gap-4">
				{colors.map(([name, color]) => (
					<View key={name} className="basis-60 flex-row items-center gap-2">
						<ColorSwatch color={color} colorName={`${name} background`} />
						<ColorSwatch
							color={`${color}-foreground`}
							colorName={`${name} foreground`}
						/>
						<Text>{name}</Text>
					</View>
				))}
			</View>
		</Section>
	</Group>
);
