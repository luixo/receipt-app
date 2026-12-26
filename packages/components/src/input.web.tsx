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
import { useTranslation } from "react-i18next";

import { Icon } from "~components/icons";
import { cn } from "~components/utils";

import type { Props } from "./input.base";
import { useMutationErrors, usePasswordVisibility } from "./input.base";

export type { InputHandler, Props } from "./input.base";

const useInputValue = ({
	value,
	defaultValue,
	isClearable,
	onValueChange,
}: Pick<Props, "value" | "defaultValue" | "isClearable" | "onValueChange">) => {
	const [localValue, setLocalValue] = React.useState(defaultValue ?? "");
	if (!isClearable || value !== undefined) {
		return { value, defaultValue, onChange: onValueChange };
	}
	return {
		value: localValue,
		onChange: (nextValue: string) => {
			setLocalValue(nextValue);
			onValueChange?.(nextValue);
		},
	};
};

export const ClearInputButton = ({
	isDisabled,
	onPress,
}: {
	isDisabled?: boolean;
	onPress: () => void;
}) => {
	const { t } = useTranslation("default");
	return (
		<Icon
			name="close"
			className="size-icon-sm transition-opacity hover:opacity-80"
			aria-label={t("components.clearInput")}
			onClick={isDisabled ? undefined : onPress}
		/>
	);
};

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
	startContentClassName,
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
	const { isDisabled, messageClassName, description } = useMutationErrors({
		isDisabled: disabledProp,
		description: descriptionProp,
		mutation,
		fieldError,
		continuousMutations,
	});
	const fieldProps = {
		...useInputValue({ value, defaultValue, isClearable, onValueChange }),
		name,
		isRequired,
		isReadOnly,
		isDisabled,
		isInvalid,
		className,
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
			{label && !hideLabel ? (
				<Label className={messageClassName}>{label}</Label>
			) : null}
			{multiline ? (
				<div className="flex items-start gap-xs">
					<TextArea {...inputProps} className={cn(inputClassName, "flex-1")} />
					{endContent}
				</div>
			) : hasGroup ? (
				<InputGroup variant={variant}>
					{startContent ? (
						<InputGroup.Prefix className={startContentClassName}>
							{startContent}
						</InputGroup.Prefix>
					) : null}
					<InputGroup.Input {...inputProps} />
					<InputGroup.Suffix className={cn("gap-xs")}>
						{endContent}
						{fieldProps.value && isClearable && !isReadOnly ? (
							<ClearInputButton
								isDisabled={isDisabled}
								onPress={() => fieldProps.onChange?.("")}
							/>
						) : null}
					</InputGroup.Suffix>
				</InputGroup>
			) : (
				<InputRaw {...inputProps} />
			)}
			{description ? (
				<Description className={cn("whitespace-pre-wrap", messageClassName)}>
					{description}
				</Description>
			) : null}
			{errorMessage ? <FieldErrorRaw>{errorMessage}</FieldErrorRaw> : null}
		</TextField>
	);
};
