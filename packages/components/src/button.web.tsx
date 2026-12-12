import type React from "react";

import {
	ButtonGroup as ButtonGroupRaw,
	Button as ButtonRaw,
} from "@heroui/button";

import { getAppearance } from "./button.base";
import type { ButtonGroupProps, ButtonProps } from "./button.base";

export const Button: React.FC<ButtonProps> = ({
	testID,
	variant,
	tone,
	...props
}) => (
	<ButtonRaw
		{...props}
		{...getAppearance(variant, tone)}
		aria-label={
			props["aria-label"] ?? (props.isIconOnly ? props.title : undefined)
		}
		data-testid={testID}
	/>
);

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
	testID,
	variant,
	tone,
	...props
}) => (
	<ButtonGroupRaw
		{...props}
		{...getAppearance(variant, tone)}
		data-testid={testID}
	/>
);
