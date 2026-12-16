import type React from "react";

import type { MaybeText } from "./text.web";
import type { Props as ViewProps, ViewReactNode } from "./view";

export type ButtonProps = Pick<ViewProps, "onPress" | "testID"> & {
	size?: "sm" | "md" | "lg";
	variant?:
		| "primary"
		| "secondary"
		| "tertiary"
		| "outline"
		| "ghost"
		| "danger"
		| "danger-soft"
		| "soft"
		| "muted";
	tone?: "neutral" | "accent" | "secondary" | "success" | "warning" | "danger";
	radius?: "none" | "sm" | "md" | "lg" | "full";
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
	| "tone"
	| "className"
	| "fullWidth"
	| "size"
	| "variant"
	| "radius"
	| "isDisabled"
	| "isIconOnly"
	| "testID"
> & {
	children?: React.ReactNode;
};

const variants = {
	primary: "solid",
	secondary: "solid",
	tertiary: "light",
	outline: "bordered",
	ghost: "ghost",
	danger: "solid",
	"danger-soft": "flat",
	soft: "flat",
	muted: "faded",
} as const;

const defaultColors: Partial<
	Record<keyof typeof variants, "primary" | "secondary" | "danger">
> = {
	primary: "primary",
	secondary: "secondary",
	danger: "danger",
	"danger-soft": "danger",
};

const colors = {
	neutral: "default",
	accent: "primary",
	secondary: "secondary",
	success: "success",
	warning: "warning",
	danger: "danger",
} as const;

export const getAppearance = (
	variant: ButtonProps["variant"],
	tone: ButtonProps["tone"],
) => ({
	variant: variant === undefined ? undefined : variants[variant],
	color:
		tone === undefined
			? variant === undefined
				? undefined
				: defaultColors[variant]
			: colors[tone],
});
