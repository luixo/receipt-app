import type React from "react";

import { Checkbox as CheckboxRaw } from "@heroui/react";

import { cn } from "~components/utils";

import type { Props } from "./checkbox.base";

const getIcon = (
	icon: Props["icon"],
): React.ComponentProps<typeof CheckboxRaw>["icon"] =>
	icon === undefined || icon === null
		? undefined
		: ({ className, ...state }) => (
				<span
					className={cn(className, "flex size-4 items-center justify-center")}
				>
					{typeof icon === "function" ? icon(state) : icon}
				</span>
			);

export const Checkbox: React.FC<Props> = ({
	children,
	variant,
	icon,
	className,
	testID = "checkbox",
	...props
}) => (
	<CheckboxRaw
		{...props}
		color={variant}
		icon={getIcon(icon)}
		classNames={{
			wrapper: cn(
				!children && "me-0",
				className && "after:bg-inherit",
				className,
			),
		}}
		data-testid={testID}
	>
		{children}
	</CheckboxRaw>
);
