import React from "react";

import { FieldError as FieldErrorRaw, Label, NumberField } from "@heroui/react";
import { ButtonContext } from "react-aria-components/Button";

import type { InputHandler, Props as InputProps } from "~components/input";
import { cn, getErrorState, getMutationLoading } from "~components/utils";
import { View } from "~components/view";

// React Aria validates beforeinput and commits full-field pastes directly.
const normalizeDecimal = (event: InputEvent | ClipboardEvent) => {
	const input = event.currentTarget;
	if (
		!(input instanceof HTMLInputElement) ||
		input.disabled ||
		input.readOnly
	) {
		return;
	}
	const text =
		event instanceof InputEvent
			? event.data
			: event.clipboardData?.getData("text/plain").trim();
	if (!text || !/^[+-]?\d*[.,]\d*$/.test(text)) {
		return;
	}
	const formatter = new Intl.NumberFormat(navigator.language);
	const decimal = formatter
		.formatToParts(1.1)
		.find((part) => part.type === "decimal")?.value;
	if (!decimal || text.includes(decimal)) {
		return;
	}
	// Prefer an exact locale grouping match on paste, e.g. "1,234" in en-US.
	if (text.length > 1) {
		const unsigned = text.replace(/^[+-]/, "");
		if (formatter.format(Number(unsigned.replace(/[.,]/, ""))) === unsigned) {
			return;
		}
	}
	event.preventDefault();
	event.stopPropagation();
	input.setRangeText(
		text.replace(/[.,]/, decimal),
		input.selectionStart ?? 0,
		input.selectionEnd ?? 0,
		"end",
	);
	input.dispatchEvent(new Event("input", { bubbles: true }));
};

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
	continuousMutations = false,
	fractionDigits,
	formatOptions,
	ref,
	onKeyPress,
	variant,
	...props
}) => {
	const innerRef = React.useRef<HTMLInputElement>(null);
	React.useEffect(() => {
		const input = innerRef.current;
		input?.addEventListener("beforeinput", normalizeDecimal, true);
		input?.addEventListener("paste", normalizeDecimal, true);
		return () => {
			input?.removeEventListener("beforeinput", normalizeDecimal, true);
			input?.removeEventListener("paste", normalizeDecimal, true);
		};
	}, []);
	React.useImperativeHandle(
		ref,
		() => ({
			focus: () => innerRef.current?.focus(),
			blur: () => innerRef.current?.blur(),
		}),
		[],
	);
	const isMutationLoading = getMutationLoading(mutation);
	const { isWarning, isError, errors } = getErrorState({
		mutation,
		fieldError,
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
			isDisabled={
				(continuousMutations ? false : isMutationLoading) || props.isDisabled
			}
			isInvalid={
				errors.length !== 0 || props.isInvalid || Boolean(props.errorMessage)
			}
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
						<View className="flex-row items-center gap-2 px-2">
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
						<View className="flex-row items-center gap-2 px-2">
							{props.endContent}
						</View>
					) : null}
				</NumberField.Group>
			</ButtonContext>
			{errors.length === 0 && !props.errorMessage ? null : (
				<FieldErrorRaw
					className={cn(
						"whitespace-pre-wrap",
						isWarning && "text-warning",
						isError && "text-danger",
					)}
				>
					{errors.join("\n") || props.errorMessage}
				</FieldErrorRaw>
			)}
		</NumberField>
	);
};
