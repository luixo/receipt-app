import type React from "react";

import {
	ButtonGroup as ButtonGroupRaw,
	Button as ButtonRaw,
} from "@heroui/react";

import { InteractiveParentContext } from "~components/interactive-parent-context.web";
import { Spinner } from "~components/spinner";

import type { ButtonGroupProps, ButtonProps } from "./button.base";

export const ButtonContent: React.FC<
	Pick<
		ButtonProps,
		"startContent" | "endContent" | "isPending" | "isIconOnly" | "children"
	>
> = ({ startContent, endContent, isPending, isIconOnly, children }) => (
	<InteractiveParentContext value>
		{startContent}
		{isPending ? <Spinner size="sm" /> : null}
		{isPending && isIconOnly ? null : children}
		{endContent}
	</InteractiveParentContext>
);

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
		<ButtonContent
			startContent={startContent}
			endContent={endContent}
			isPending={props.isPending}
			isIconOnly={props.isIconOnly}
		>
			{children}
		</ButtonContent>
	</ButtonRaw>
);

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
	testID,
	...props
}) => <ButtonGroupRaw {...props} data-testid={testID} />;
