import type React from "react";

import type { InputHandler, Props as InputProps } from "~components/input";
import { bigIntToNumber, numberToBigInt } from "~utils/bigint";

type Values<T> = {
	defaultValue?: T;
	minValue?: T;
	maxValue?: T;
};

type ValueProps =
	| (Values<number> & {
			valueType?: "number";
			value?: number;
			onValueChange?: (value: number) => void;
	  })
	| (Values<bigint> & {
			valueType: "bigint";
			// TanStack Form restores the default for undefined, not for null.
			value?: bigint | null;
			onValueChange?: (value: bigint | null) => void;
	  });

export type Props = ValueProps & {
	ref?: React.RefObject<InputHandler>;
	fractionDigits: number;
	formatOptions?: Intl.NumberFormatOptions;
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

export const getNumberInputProps = (props: Props) => {
	if (props.valueType !== "bigint") {
		return props;
	}
	const { fractionDigits, onValueChange } = props;
	const toNumber = (value?: bigint) =>
		value === undefined ? undefined : bigIntToNumber(value, fractionDigits);
	const value = props.value === null ? Number.NaN : toNumber(props.value);
	return {
		...props,
		value,
		defaultValue: toNumber(props.defaultValue),
		minValue: toNumber(props.minValue),
		maxValue: toNumber(props.maxValue),
		onValueChange: (next: number) => {
			// An unchanged rounded display must not overwrite an exact bigint.
			if (!Object.is(next, value)) {
				onValueChange?.(
					Number.isFinite(next) ? numberToBigInt(next, fractionDigits) : null,
				);
			}
		},
	};
};
