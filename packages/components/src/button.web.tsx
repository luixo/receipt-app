import type React from "react";

import {
	ButtonGroup as ButtonGroupRaw,
	Button as ButtonRaw,
} from "@heroui/react";

import { InteractiveParentContext } from "~components/interactive-parent-context.web";
import { Spinner } from "~components/spinner";

import type { ButtonGroupProps, ButtonProps } from "./button.base";

export const Button: React.FC<ButtonProps> = ({
	testID,
	startContent,
	endContent,
	children,
	...props
}) => (
	<ButtonRaw
		{...props}
		aria-label={
			props["aria-label"] ?? (props.isIconOnly ? props.title : undefined)
		}
		data-testid={testID}
	>
		<InteractiveParentContext value>
			{startContent}
			{props.isPending ? <Spinner size="sm" /> : null}
			{children}
			{endContent}
		</InteractiveParentContext>
	</ButtonRaw>
);

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
	testID,
	...props
}) => <ButtonGroupRaw {...props} data-testid={testID} />;
