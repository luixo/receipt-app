import React from "react";

import { useLocale } from "~app/hooks/use-locale";
import { Input } from "~components/input";

import type { Props } from "./number-input.base";
import { getNumberInputProps } from "./number-input.base";

export const NumberInput: React.FC<Props> = (inputProps) => {
	const {
		fractionDigits,
		formatOptions,
		valueType,
		defaultValue,
		value,
		onValueChange,
		onBlur,
		minValue,
		maxValue,
		onKeyPress,
		endContent,
		isDisabled,
		isReadOnly,
		...props
	} = getNumberInputProps(inputProps);
	const locale = useLocale();
	const formatNumber = React.useCallback(
		(input?: number) =>
			input === undefined || Number.isNaN(input)
				? ""
				: new Intl.NumberFormat(locale, {
						maximumFractionDigits: fractionDigits,
						...formatOptions,
					}).format(input),
		[locale, formatOptions, fractionDigits],
	);
	const [rawInput, setRawInput] = React.useState<string>();
	const controlled = "value" in inputProps;
	const [uncontrolledValue, setUncontrolledValue] =
		React.useState(defaultValue);
	const currentValue = controlled ? value : uncontrolledValue;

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
	const commit = () => {
		if (rawInput === undefined) {
			return;
		}
		setRawInput(undefined);
		const next = getNumberValue(rawInput);
		const cleared = valueType === "bigint" && rawInput === "";
		if (!Number.isFinite(next) && !cleared) {
			return;
		}
		if (!controlled) {
			setUncontrolledValue(cleared ? undefined : next);
		}
		if (next !== currentValue) {
			onValueChange?.(next);
		}
	};
	return (
		<Input
			{...props}
			onBlur={() => {
				commit();
				onBlur?.();
			}}
			value={rawInput ?? formatNumber(currentValue)}
			onValueChange={setRawInput}
			onKeyPress={(key) => {
				onKeyPress?.(key);
				if (key === "Enter" || key === "Esc") {
					commit();
				}
			}}
			isDisabled={isDisabled}
			isReadOnly={isReadOnly}
			endContent={endContent}
		/>
	);
};
