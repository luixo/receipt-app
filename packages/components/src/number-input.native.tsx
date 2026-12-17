import React from "react";

import { useLocale } from "~app/hooks/use-locale";
import { Input } from "~components/input";

import type { Props } from "./number-input";

export const NumberInput: React.FC<Props> = ({
	fractionDigits,
	formatOptions,
	defaultValue,
	value,
	onValueChange,
	minValue,
	maxValue,
	onKeyPress,
	endContent,
	isDisabled,
	isReadOnly,
	...props
}) => {
	const locale = useLocale();
	const formatNumber = React.useCallback(
		(input?: number) =>
			input === undefined
				? ""
				: new Intl.NumberFormat(locale, {
						maximumFractionDigits: fractionDigits,
						...formatOptions,
					}).format(input),
		[locale, formatOptions, fractionDigits],
	);
	const [rawInput, setRawInput] = React.useState<string>(() =>
		formatNumber(value ?? defaultValue),
	);

	const validateNumber = React.useCallback(
		(input: number) =>
			Math.min(Math.max(minValue ?? -Infinity, input), maxValue ?? Infinity),
		[maxValue, minValue],
	);
	const getNumberValue = React.useCallback(
		(input: string) => {
			const commitedInput = input.replaceAll(",", ".");
			if (commitedInput === "") {
				return Number.NaN;
			}
			const parsedNumber = Number(commitedInput);
			if (Number.isNaN(parsedNumber)) {
				// Bail out if not a number
				return Number.NaN;
			}
			if (parsedNumber < 0 && typeof minValue === "number" && minValue >= 0) {
				// Bail out if negative number
				return Number.NaN;
			}
			return validateNumber(parsedNumber);
		},
		[minValue, validateNumber],
	);
	const commit = React.useCallback(
		(input: number) => {
			if (Number.isNaN(input)) {
				setRawInput(formatNumber(value));
				return;
			}
			if (input !== value) {
				onValueChange?.(input);
			}
			setRawInput(formatNumber(input));
		},
		[formatNumber, onValueChange, value],
	);
	return (
		<Input
			{...props}
			onBlur={() => commit(getNumberValue(rawInput))}
			value={rawInput}
			onValueChange={setRawInput}
			onKeyPress={(key) => {
				onKeyPress?.(key);
				if (key === "Enter" || key === "Esc") {
					commit(getNumberValue(rawInput));
				}
			}}
			isDisabled={isDisabled}
			isReadOnly={isReadOnly}
			endContent={endContent}
		/>
	);
};
