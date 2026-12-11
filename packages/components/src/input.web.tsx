import React from "react";

import {
	Description,
	FieldError as FieldErrorRaw,
	InputGroup,
	Input as InputRaw,
	Label,
	TextArea,
	TextField,
} from "@heroui/react";

import { Icon } from "~components/icons";
import { cn } from "~components/utils";

import { useMutationErrors, usePasswordVisibility } from "./input.base";
import type { Props } from "./input.base";

export type { InputHandler, Props } from "./input.base";

export const Input: React.FC<Props> = ({
	variant,
	fieldError,
	mutation,
	multiline,
	ref,
	onPress,
	onKeyPress,
	continuousMutations,
	inputClassName,
	testID,
	value,
	onValueChange,
	defaultValue,
	placeholder,
	name,
	isRequired,
	isReadOnly,
	autoFocus,
	label,
	hideLabel,
	errorMessage,
	description: descriptionProp,
	startContent,
	endContent: endContentProp,
	className,
	isClearable,
	onBlur,
	onFocus,
	autoCapitalize,
	autoComplete,
	isDisabled: disabledProp,
	isInvalid,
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
		endContent: endContentProp,
	});
	const {
		isDisabled,
		className: mutationClassName,
		description,
	} = useMutationErrors({
		isDisabled: disabledProp,
		mutation,
		fieldError,
		continuousMutations,
	});
	const fieldProps = {
		value,
		defaultValue,
		name,
		isRequired,
		isReadOnly,
		isDisabled,
		isInvalid,
		className: cn(mutationClassName, className),
		onChange: onValueChange,
	};
	const inputProps: (React.ComponentProps<typeof InputRaw> &
		React.ComponentProps<typeof TextArea>) & { "data-testid"?: string } = {
		ref: innerRef as React.Ref<HTMLInputElement> &
			React.Ref<HTMLTextAreaElement>,
		variant,
		placeholder,
		autoFocus,
		autoCapitalize,
		autoComplete,
		onBlur,
		onFocus,
		"aria-label": props["aria-label"] ?? (hideLabel ? label : undefined),
		"data-testid": testID,
		className: inputClassName,
		onClick: onPress,
		onKeyDown: (e: React.KeyboardEvent) => onKeyPress?.(e.key),
		type: type ?? "text",
	};
	const hasGroup = Boolean(
		startContent || endContentProp || isClearable || props.type === "password",
	);
	return (
		<TextField {...fieldProps} data-testid="input-wrapper">
			{label && !hideLabel ? <Label>{label}</Label> : null}
			{multiline ? (
				<div className="flex items-start gap-2">
					<TextArea {...inputProps} className={cn(inputClassName, "flex-1")} />
					{endContent}
				</div>
			) : hasGroup ? (
				<InputGroup variant={variant}>
					{startContent ? (
						<InputGroup.Prefix>{startContent}</InputGroup.Prefix>
					) : null}
					<InputGroup.Input {...inputProps} />
					<InputGroup.Suffix className="gap-2">
						{endContent}
						{value && isClearable ? (
							<Icon name="close" onClick={() => onValueChange?.("")} />
						) : null}
					</InputGroup.Suffix>
				</InputGroup>
			) : (
				<InputRaw {...inputProps} />
			)}
			{descriptionProp || description ? (
				<Description className="whitespace-pre">
					{description || descriptionProp}
				</Description>
			) : null}
			{errorMessage ? <FieldErrorRaw>{errorMessage}</FieldErrorRaw> : null}
		</TextField>
	);
};
