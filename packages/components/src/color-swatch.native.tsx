import type React from "react";

import { useCSSVariable } from "uniwind";

import { View } from "~components/view";

import type { Props } from "./color-swatch.base";

export const ColorSwatch: React.FC<Props> = ({ color, colorName, testID }) => {
	const backgroundColor = useCSSVariable(color);
	return (
		<View
			role="img"
			aria-label={colorName}
			className="size-icon-lg rounded-2xl border-(length:--border-width) border-border"
			style={{
				backgroundColor:
					typeof backgroundColor === "string" ? backgroundColor : undefined,
			}}
			testID={testID}
		/>
	);
};
