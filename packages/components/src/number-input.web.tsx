import React from "react";

import { FieldError as FieldErrorRaw, Label, NumberField } from "@heroui/react";
import { I18nProvider } from "react-aria-components";
import { ButtonContext } from "react-aria-components/Button";

import { useRegionalFormats } from "~app/hooks/use-locale";
import type { InputHandler, Props as InputProps } from "~components/input";
import { useMutationErrors } from "~components/input.base";
import { cn } from "~components/utils";
import { View } from "~components/view";

// React Aria validates beforeinput and commits full-field pastes directly.
const normalizeDecimal = (
	event: InputEvent | ClipboardEvent,
	locale: string,
	decimal: string,
) => {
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
	if (text.includes(decimal)) {
		return;
	}
	// Prefer an exact locale grouping match on paste, e.g. "1,234" in en-US.
	if (text.length > 1) {
		const formatter = new Intl.NumberFormat(locale);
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
	continuousMutations,
	fractionDigits,
	formatOptions,
	ref,
	onKeyPress,
	variant,
	...props
}) => {
	const innerRef = React.useRef<HTMLInputElement>(null);
	const { locale, decimalSeparator } = useRegionalFormats();
	React.useEffect(() => {
		const input = innerRef.current;
		const normalize = (event: InputEvent | ClipboardEvent) =>
			normalizeDecimal(event, locale, decimalSeparator);
		input?.addEventListener("beforeinput", normalize, true);
		input?.addEventListener("paste", normalize, true);
		return () => {
			input?.removeEventListener("beforeinput", normalize, true);
			input?.removeEventListener("paste", normalize, true);
		};
	}, [locale, decimalSeparator]);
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
		<I18nProvider locale={locale}>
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
							<View className="flex-row items-center gap-xs px-inset-xs">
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
					<FieldErrorRaw
						className={cn("whitespace-pre-wrap", messageClassName)}
					>
						{description || props.errorMessage}
					</FieldErrorRaw>
				)}
			</NumberField>
		</I18nProvider>
	);
};
