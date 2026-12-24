import React from "react";

import { NumberInput as NumberInputRaw } from "@heroui/react";

import type { InputHandler, Props as InputProps } from "~components/input";
import { useMutationErrors } from "~components/input.base";
import { InputWrapper, fieldVariants } from "~components/input.web";
import { cn } from "~components/utils";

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
	React.useImperativeHandle(
		ref,
		() => ({
			focus: () => innerRef.current?.focus(),
			blur: () => innerRef.current?.blur(),
		}),
		[],
	);
	const { isDisabled, color, description, hasErrors } = useMutationErrors({
		isDisabled: props.isDisabled,
		mutation,
		fieldError,
		continuousMutations,
	});
	const isSSR = typeof window === "undefined";
	return (
		<NumberInputRaw
			as={InputWrapper}
			ref={innerRef}
			{...props}
			variant={variant && fieldVariants[variant]}
			labelPlacement={
				variant === "secondary" && !props.label ? "outside-left" : undefined
			}
			isDisabled={isDisabled}
			color={color}
			description={description}
			isInvalid={hasErrors || props.isInvalid}
			classNames={{
				base: className,
				description: cn(
					"whitespace-pre",
					color === "warning" ? "text-warning" : undefined,
				),
			}}
			step={10 ** -fractionDigits}
			hideStepper
			formatOptions={
				isSSR
					? // iPhone make some format options mismatch on hydration
						// see https://github.com/adobe/react-spectrum/issues/8503
						{ maximumFractionDigits: 0, ...formatOptions }
					: { maximumFractionDigits: fractionDigits, ...formatOptions }
			}
			onKeyDown={(e) => onKeyPress?.(e.key)}
		/>
	);
};
