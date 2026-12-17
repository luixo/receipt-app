import React from "react";

import { Input as InputRaw, Textarea } from "@heroui/input";

import { cn } from "~components/utils";

import type { Props } from "./input.base";
import { useMutationErrors, usePasswordVisibility } from "./input.base";

export type { Props, InputHandler } from "./input.base";

export const fieldVariants = {
	primary: "flat",
	secondary: "bordered",
} as const;

export const InputWrapper: React.FC<React.ComponentProps<"div">> = (props) => (
	<div {...props} data-testid="input-wrapper" />
);

export const Input: React.FC<Props> = ({
	fieldError,
	mutation,
	multiline,
	ref,
	onPress,
	onKeyPress,
	continuousMutations,
	inputClassName,
	testID,
	hideLabel,
	label,
	variant,
	...props
}) => {
	const innerRef = React.useRef<HTMLInputElement | HTMLTextAreaElement>(null);
	React.useImperativeHandle(
		ref,
		() => ({
			focus: () => innerRef.current?.focus(),
			blur: () => innerRef.current?.blur(),
		}),
		[],
	);
	const { endContent, type } = usePasswordVisibility({
		type: props.type,
		endContent: props.endContent,
	});
	const { isDisabled, color, description } = useMutationErrors({
		isDisabled: props.isDisabled,
		description: props.description,
		mutation,
		fieldError,
		continuousMutations,
	});
	const Component = (multiline ? Textarea : InputRaw) as typeof InputRaw;
	return (
		<Component
			as={InputWrapper}
			ref={innerRef as React.RefObject<HTMLInputElement | null>}
			{...props}
			variant={variant && fieldVariants[variant]}
			label={hideLabel ? undefined : label}
			aria-label={props["aria-label"] ?? (hideLabel ? label : undefined)}
			onClick={onPress}
			onKeyDown={(e) => onKeyPress?.(e.key)}
			isDisabled={isDisabled}
			color={color}
			description={description}
			classNames={{
				description: cn(
					"whitespace-pre",
					color === "warning" ? "text-warning" : undefined,
				),
				input: inputClassName,
			}}
			type={type ?? "text"}
			endContent={endContent}
			data-testid={testID}
		/>
	);
};
