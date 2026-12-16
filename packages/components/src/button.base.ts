import type React from "react";

import type { MaybeText } from "./text.web";
import type { Props as ViewProps, ViewReactNode } from "./view";

export type ButtonProps = Pick<ViewProps, "onPress" | "testID"> & {
	size?: "sm" | "md" | "lg";
	variant?: keyof typeof appearance;
	fullWidth?: boolean;
	isDisabled?: boolean;
	isIconOnly?: boolean;
	className?: string;
	isLoading?: boolean;
	startContent?: ViewReactNode;
	endContent?: ViewReactNode;
	title?: string;
	"aria-label"?: string;
	"aria-pressed"?: boolean;
	as?: React.ElementType;
	type?: "button" | "submit" | "reset";
	form?: string;
	children?: MaybeText | ViewReactNode;
};

export type ButtonGroupProps = Pick<
	ButtonProps,
	| "className"
	| "fullWidth"
	| "size"
	| "variant"
	| "isDisabled"
	| "isIconOnly"
	| "testID"
> & {
	children?: React.ReactNode;
};

const appearance = {
	primary: { variant: "solid", color: "primary" },
	secondary: { variant: "solid", color: "secondary" },
	tertiary: { variant: "light", color: "default" },
	outline: { variant: "bordered", color: "default" },
	ghost: { variant: "ghost", color: "default" },
	danger: { variant: "solid", color: "danger" },
	"danger-soft": { variant: "flat", color: "danger" },
} as const;

export const getAppearance = (variant: ButtonProps["variant"]) =>
	variant === undefined ? undefined : appearance[variant];
