import React from "react";

import { useRegionalFormats } from "~app/hooks/use-locale";
import { Input } from "~components/input";
import { getNumberInputFormat } from "~components/number-input-format";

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
	const formats = useRegionalFormats();
	const { format, parse } = React.useMemo(
		() =>
			getNumberInputFormat(formats, {
				maximumFractionDigits: fractionDigits,
				...formatOptions,
			}),
		[formats, formatOptions, fractionDigits],
	);
	const [rawInput, setRawInput] = React.useState<string>();
	const controlled = "value" in inputProps;
	const [uncontrolledValue, setUncontrolledValue] =
		React.useState(defaultValue);
	const currentValue = controlled ? value : uncontrolledValue;

	const commit = () => {
		if (rawInput === undefined) {
			return;
		}
		setRawInput(undefined);
		const parsed = parse(rawInput);
		const cleared = valueType === "bigint" && rawInput === "";
		if (
			(!Number.isFinite(parsed) && !cleared) ||
			(parsed < 0 && minValue !== undefined && minValue >= 0)
		) {
			return;
		}
		const next = Math.min(
			Math.max(minValue ?? -Infinity, parsed),
			maxValue ?? Infinity,
		);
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
			value={
				rawInput ??
				(currentValue === undefined || Number.isNaN(currentValue)
					? ""
					: format(currentValue))
			}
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
