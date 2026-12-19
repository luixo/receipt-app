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
		| "danger-soft";
	fullWidth?: boolean;
	isDisabled?: boolean;
	isIconOnly?: boolean;
	className?: string;
	isPending?: boolean;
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
