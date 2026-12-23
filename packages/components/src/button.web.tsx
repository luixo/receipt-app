import type React from "react";

import {
	ButtonGroup as ButtonGroupRaw,
	Button as ButtonRaw,
	Spinner,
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

export const useButtonAppearance = (
	variant: ButtonProps["variant"],
	className?: string,
) => {
	// HeroUI v2 types the context as present even outside a group.
	const group = useButtonGroupContext() as
		| ReturnType<typeof useButtonGroupContext>
		| undefined;
	const { variant: webVariant, color } =
		variant === undefined && group ? group : appearance[variant ?? "primary"];
	return {
		group,
		variant: webVariant,
		color,
		className: cn(
			webVariant === "flat" &&
				(color === "danger"
					? "text-danger-700"
					: "bg-default text-primary-700"),
			className,
		),
	};
};

export const ButtonContent: React.FC<
	Pick<ButtonProps, "isPending" | "isIconOnly" | "size" | "children">
> = ({ isPending, isIconOnly, size, children }) => (
	<>
		{isPending ? (
			<Spinner color="current" size={size === "lg" ? "md" : "sm"} />
		) : null}
		{isPending && isIconOnly ? null : children}
	</>
);

export const Button: React.FC<ButtonProps> = ({
	testID,
	isPending,
	variant,
	className,
	children,
	...props
}) => {
	const { group, ...styles } = useButtonAppearance(variant, className);
	return (
		<ButtonRaw
			{...props}
			isDisabled={isPending || props.isDisabled}
			data-loading={isPending || undefined}
			{...styles}
			aria-label={
				props["aria-label"] ?? (props.isIconOnly ? props.title : undefined)
			}
			data-testid={testID}
		>
			<ButtonContent
				isPending={isPending}
				isIconOnly={props.isIconOnly}
				size={props.size ?? group?.size}
			>
				{children}
			</ButtonContent>
		</ButtonRaw>
	);
};

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
	testID,
	variant = "primary",
	...props
}) => (
	<ButtonGroupRaw {...props} {...appearance[variant]} data-testid={testID} />
);
