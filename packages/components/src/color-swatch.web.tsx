import type React from "react";

import type { Props } from "./color-swatch.base";

export const ColorSwatch: React.FC<Props> = ({ color, colorName, testID }) => {
	const value = color.startsWith("--heroui-")
		? `hsl(var(${color}))`
		: `var(${color})`;
	return (
		<span
			// oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- A live CSS color has no image URL.
			role="img"
			aria-label={colorName}
			className="size-8 rounded-2xl border border-border"
			style={{ backgroundColor: value }}
			data-testid={testID}
		/>
	);
};
