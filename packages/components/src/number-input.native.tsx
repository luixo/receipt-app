import React from "react";

import { useRegionalFormats } from "~app/hooks/use-locale";
import { Input } from "~components/input";
import { getNumberInputFormat } from "~components/number-input-format";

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
	const formats = useRegionalFormats();
	const { format, parse } = React.useMemo(
		() =>
			getNumberInputFormat(formats, {
				maximumFractionDigits: fractionDigits,
				...formatOptions,
			}),
		[formats, formatOptions, fractionDigits],
	);
	const [uncontrolledValue, setUncontrolledValue] =
		React.useState(defaultValue);
	const [rawInput, setRawInput] = React.useState<string>();
	const currentValue = value ?? uncontrolledValue;

	const commit = () => {
		if (rawInput === undefined) {
			return;
		}
		const parsed = parse(rawInput);
		setRawInput(undefined);
		if (
			!Number.isFinite(parsed) ||
			(parsed < 0 && minValue !== undefined && minValue >= 0)
		) {
			return;
		}
		const input = Math.min(
			Math.max(minValue ?? -Infinity, parsed),
			maxValue ?? Infinity,
		);
		if (value === undefined) {
			setUncontrolledValue(input);
		}
		if (input !== currentValue) {
			onValueChange?.(input);
		}
	};
	return (
		<Input
			{...props}
			onBlur={commit}
			value={
				rawInput ?? (currentValue === undefined ? "" : format(currentValue))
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
