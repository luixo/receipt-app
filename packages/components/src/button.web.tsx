import type React from "react";

import {
	ButtonGroup as ButtonGroupRaw,
	Button as ButtonRaw,
	useButtonGroupContext,
} from "@heroui/react";

import { cn } from "~components/utils";

import type { ButtonGroupProps, ButtonProps } from "./button.base";

const appearance = {
	primary: { variant: "solid", color: "primary" },
	secondary: { variant: "flat", color: "primary" },
	tertiary: { variant: "solid", color: "default" },
	outline: { variant: "bordered", color: "default" },
	ghost: { variant: "light", color: "default" },
	danger: { variant: "solid", color: "danger" },
	"danger-soft": { variant: "flat", color: "danger" },
} as const;

export const Button: React.FC<ButtonProps & { as?: "a" }> = ({
	testID,
	isPending,
	variant,
	className,
	...props
}) => {
	const group = useButtonGroupContext();
	const { variant: webVariant, color } =
		variant === undefined && Boolean(group)
			? group
			: appearance[variant ?? "primary"];
	return (
		<ButtonRaw
			{...props}
			isLoading={isPending}
			variant={webVariant}
			color={color}
			className={cn(
				webVariant === "flat" &&
					(color === "danger"
						? "text-danger-700"
						: "bg-default text-primary-700"),
				className,
			)}
			aria-label={
				props["aria-label"] ?? (props.isIconOnly ? props.title : undefined)
			}
			data-testid={testID}
		/>
	);
};

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
	testID,
	variant = "primary",
	...props
}) => (
	<ButtonGroupRaw {...props} {...appearance[variant]} data-testid={testID} />
);
