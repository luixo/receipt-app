import React from "react";

import { Icon, iconNames } from "~components/icons";
import { Text } from "~components/text";
import { View } from "~components/view";

import { Group } from "./showcase-section";

export const IconsShowcase = () => {
	const [selected, setSelected] = React.useState("none");
	return (
		<Group title="Icons">
			<Text>Selected icon: {selected}</Text>
			<View className="flex-row flex-wrap gap-3">
				{iconNames.toSorted().map((name) => (
					<View key={name} className="w-28 items-center gap-1">
						<Icon
							name={name}
							aria-label={name}
							className="size-8"
							onClick={() => setSelected(name)}
						/>
						<Text>{name}</Text>
					</View>
				))}
			</View>
		</Group>
	);
};
