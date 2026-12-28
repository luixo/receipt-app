import React from "react";

import { FieldError as FieldErrorRaw, Label, NumberField } from "@heroui/react";
import { ButtonContext } from "react-aria-components/Button";

import type { InputHandler, Props as InputProps } from "~components/input";
import { useMutationErrors } from "~components/input.base";
import { cn } from "~components/utils";
import { View } from "~components/view";

export type Props = {
	ref?: React.RefObject<InputHandler>;
	fractionDigits: number;
	formatOptions?: Intl.NumberFormatOptions;
	defaultValue?: number;
	value?: number;
	onValueChange?: (nextValue: number) => void;
	minValue?: number;
	maxValue?: number;
	isInvalid?: boolean;
	onKeyPress?: (key: string) => void;
} & Pick<
	InputProps,
	| "onBlur"
	| "name"
	| "startContent"
	| "startContentClassName"
	| "endContent"
	| "isDisabled"
	| "isReadOnly"
	| "isRequired"
	| "className"
	| "label"
	| "variant"
	| "errorMessage"
	| "mutation"
	| "fieldError"
	| "continuousMutations"
	| "aria-label"
>;

export const NumberInput: React.FC<Props> = ({
	className,
	fieldError,
	mutation,
	continuousMutations,
	fractionDigits,
	formatOptions,
	ref,
	onKeyPress,
	variant,
	...props
}) => {
	const innerRef = React.useRef<HTMLInputElement>(null);
	React.useImperativeHandle(
		ref,
		() => ({
			focus: () => innerRef.current?.focus(),
			blur: () => innerRef.current?.blur(),
		}),
		[],
	);
	const { isDisabled, messageClassName, description, hasErrors } =
		useMutationErrors({
			isDisabled: props.isDisabled,
			mutation,
			fieldError,
			continuousMutations,
		});
	const isSSR = typeof window === "undefined";
	return (
		<NumberField
			data-testid="input-wrapper"
			value={props.value}
			defaultValue={props.defaultValue}
			onChange={props.onValueChange}
			name={props.name}
			minValue={props.minValue}
			maxValue={props.maxValue}
			isRequired={props.isRequired}
			isReadOnly={props.isReadOnly}
			aria-label={props["aria-label"]}
			isDisabled={isDisabled}
			isInvalid={hasErrors || props.isInvalid || Boolean(props.errorMessage)}
			className={cn("max-w-full min-w-0", className)}
			step={10 ** -fractionDigits}
			variant={variant}
			formatOptions={
				isSSR
					? // iPhone make some format options mismatch on hydration
						// see https://github.com/adobe/react-spectrum/issues/8503
						{ maximumFractionDigits: 0, ...formatOptions }
					: { maximumFractionDigits: fractionDigits, ...formatOptions }
			}
		>
			{props.label ? <Label>{props.label}</Label> : null}
			{/* Our field actions aren't increment/decrement buttons. */}
			<ButtonContext value={null}>
				<NumberField.Group className="flex flex-row">
					{props.startContent ? (
						<View
							className={cn(
								"flex-row items-center gap-xs px-inset-xs",
								props.startContentClassName,
							)}
						>
							{props.startContent}
						</View>
					) : null}
					<NumberField.Input
						ref={innerRef}
						className="flex-1"
						onBlur={props.onBlur}
						onKeyDown={(e) => onKeyPress?.(e.key)}
					/>
					{props.endContent ? (
						<View className="flex-row items-center gap-xs px-inset-xs">
							{props.endContent}
						</View>
					) : null}
				</NumberField.Group>
			</ButtonContext>
			{!hasErrors && !props.errorMessage ? null : (
				<FieldErrorRaw className={cn("whitespace-pre-wrap", messageClassName)}>
					{description || props.errorMessage}
				</FieldErrorRaw>
			)}
		</NumberField>
	);
};
