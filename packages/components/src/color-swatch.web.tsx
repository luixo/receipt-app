import type React from "react";

import { ColorSwatch as ColorSwatchRaw } from "@heroui/react";

import type { Props } from "./color-swatch.base";

// React Aria can't parse OKLCH variables. Let CSS resolve the live theme color.
export const ColorSwatch: React.FC<Props> = ({ color, colorName, testID }) => (
	<ColorSwatchRaw
		colorName={colorName}
		style={{ "--color-swatch-current": `var(${color})` } as React.CSSProperties}
		data-testid={testID}
	/>
);
