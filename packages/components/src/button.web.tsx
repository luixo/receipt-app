import type React from "react";

import {
	ButtonGroup as ButtonGroupRaw,
	Button as ButtonRaw,
} from "@heroui/button";

import type { ButtonGroupProps, ButtonProps } from "./button.base";

export const Button: React.FC<ButtonProps> = ({ testID, ...props }) => (
	<ButtonRaw
		{...props}
		aria-label={
			props["aria-label"] ?? (props.isIconOnly ? props.title : undefined)
		}
		data-testid={testID}
	/>
);

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
	testID,
	...props
}) => <ButtonGroupRaw {...props} data-testid={testID} />;
