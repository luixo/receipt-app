import type React from "react";

import { Checkbox as CheckboxRaw } from "@heroui/react";

import { cn } from "~components/utils";

import type { Props } from "./checkbox.base";

export const Checkbox: React.FC<Props> = ({
	children,
	icon,
	onValueChange,
	isSelected,
	testID = "checkbox",
	isDisabled,
	isIndeterminate,
	variant,
	className,
}) => (
	<CheckboxRaw
		onChange={onValueChange}
		isSelected={isSelected}
		data-testid={testID}
		isDisabled={isDisabled}
		isIndeterminate={isIndeterminate}
		variant={variant}
	>
		<CheckboxRaw.Content data-testid="checkbox-content">
			<CheckboxRaw.Control
				className={cn(className && "before:bg-inherit", className)}
			>
				<CheckboxRaw.Indicator>{icon}</CheckboxRaw.Indicator>
			</CheckboxRaw.Control>
			{children}
		</CheckboxRaw.Content>
	</CheckboxRaw>
);
