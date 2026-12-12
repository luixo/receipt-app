import React from "react";
import type { TextInput } from "react-native";
import { Platform } from "react-native";

import { Description } from "heroui-native/description";
import { FieldError } from "heroui-native/field-error";
import { Input as InputRaw } from "heroui-native/input";
import { Label } from "heroui-native/label";
import { TextField } from "heroui-native/text-field";
import { tv } from "tailwind-variants";

import { Icon } from "~components/icons";
import {
	getFieldAppearance,
	useMutationErrors,
	usePasswordVisibility,
} from "~components/input.base";
import { Text } from "~components/text";
import { View } from "~components/view";

import type { Props } from "./input";

const input = tv({
	slots: {
		outer: "min-w-[320px]",
		base: "",
		input: "flex-1 border-transparent bg-transparent p-0 shadow-none",
		wrapper:
			"justify-center rounded-2xl border-2 border-content1 bg-content1 px-3",
		innerWrapper: "flex-row items-center justify-center",
		sideContent: "max-h-6 flex-row items-center justify-center gap-2",
		label: "text-base",
		description: "",
	},
	variants: {
		variant: {
			bordered: {
				wrapper: "border-default-200",
			},
			flat: {
				wrapper: "shadow-content1",
			},
		},
		labelPlacement: {
			outside: {},
			"outside-left": {
				base: "flex-row",
			},
			inside: {
				label: "text-sm text-content2",
			},
		},
		isInvalid: {
			true: {
				wrapper: "border-danger",
				errorMessage: "text-warning",
			},
			false: {},
		},
		size: {
			sm: {
				wrapper: "h-10 py-1.5",
				input: "text-sm leading-[18px]",
			},
			md: {
				wrapper: "h-12 py-2",
				input: "text-base leading-[20px]",
			},
			lg: {
				wrapper: "h-15 py-2.5",
				label: "text-lg",
				input: "text-xl leading-[24px]",
			},
		},
		color: {
			default: {
				input: "group-data-[has-value=true]:text-default-foreground",
			},
			primary: {
				wrapper:
					"border-primary-100 bg-primary-100 focus:bg-primary-50 active:bg-primary-50",
				input: "text-primary placeholder:text-primary",
				label: "text-primary",
				description: "text-primary",
			},
			secondary: {
				wrapper:
					"border-secondary-100 bg-secondary-100 focus:bg-secondary-50 active:bg-secondary-50",
				input: "text-secondary placeholder:text-secondary",
				label: "text-secondary",
				description: "text-secondary",
			},
			success: {
				wrapper: "border-success-100 bg-success-100",
				input:
					"text-success-600 placeholder:text-success-600 dark:text-success dark:placeholder:text-success",
				label: "text-success-600 dark:text-success",
				description: "text-success-600 dark:text-success",
			},
			warning: {
				wrapper:
					"border-warning-100 bg-warning-100 focus:bg-warning-50 active:bg-warning-50",
				input:
					"text-warning-600 placeholder:text-warning-600 dark:text-warning dark:placeholder:text-warning",
				label: "text-warning-600 dark:text-warning",
				description: "text-warning-600 dark:text-warning",
			},
			danger: {
				wrapper:
					"border-danger-100 bg-danger-100 focus:bg-danger-50 active:bg-danger-50",
				input:
					"text-danger placeholder:text-danger dark:text-danger-500 dark:placeholder:text-danger-500",
				label: "text-danger dark:text-danger-500",
				description: "text-danger dark:text-danger-500",
			},
		},
		multiline: {
			true: {
				input: "min-h-24",
			},
			false: {},
		},
	},
	defaultVariants: {
		size: "md",
		color: "default",
		multiline: false,
		labelPlacement: "inside",
		variant: "flat",
	},
	compoundVariants: [
		{
			size: "sm",
			labelPlacement: "inside",
			class: {
				wrapper: "h-8",
			},
		},
		{
			size: "md",
			labelPlacement: "inside",
			class: {
				wrapper: "h-10",
			},
		},
		{
			size: "lg",
			labelPlacement: "inside",
			class: {
				wrapper: "h-12",
			},
		},
	],
});

const focusedWrapper = {
	bordered: {
		default: "border-default-400",
		primary: "border-primary-400",
		secondary: "border-secondary-400",
		success: "border-success-400",
		warning: "border-warning-400",
		danger: "border-danger-400",
	},
	flat: {
		default: "border-default-200 bg-default-200",
		primary: "border-primary-200 bg-primary-200",
		secondary: "border-secondary-200 bg-secondary-200",
		success: "border-success-200 bg-success-200",
		warning: "border-warning-200 bg-warning-200",
		danger: "border-danger-200 bg-danger-200",
	},
};

const keyboardTypeMapping: Partial<
	Record<
		React.HTMLInputTypeAttribute,
		Partial<React.ComponentProps<typeof TextInput>>
	>
> = {
	text: {
		keyboardType: "default",
	},
	email: {
		keyboardType: "email-address",
		autoComplete: "email",
		autoCapitalize: "none",
	},
	tel: {
		keyboardType: "phone-pad",
	},
	url: {
		keyboardType: "url",
	},
	number: {
		keyboardType: "numeric",
	},
	password: {
		keyboardType: Platform.OS === "android" ? "visible-password" : "default",
		secureTextEntry: true,
	},
	search: {
		keyboardType: "default",
		returnKeyType: "search",
	},
	date: {
		keyboardType: "numeric",
	},
	time: {
		keyboardType: "numeric",
	},
	"datetime-local": {
		keyboardType: "numeric",
	},
	month: {
		keyboardType: "numeric",
	},
	week: {
		keyboardType: "numeric",
	},
};

const InnerInput = ({
	ref,
	value,
	onValueChange,
	className,
	placeholder,
	color,
	isDisabled,
	isReadOnly,
	label,
	startContent,
	endContent,
	multiline,
	isRequired,
	errorMessage,
	isInvalid = Boolean(errorMessage),
	description,
	defaultValue,
	type,
	isClearable,
	autoComplete,
	labelPlacement = "inside",
	onBlur,
	onFocus,
	size,
	autoFocus,
	autoCapitalize,
	onPress,
	onKeyPress,
	"aria-label": ariaLabel,
	variant,
	inputClassName,
}: Omit<
	Props,
	"ref" | "mutation" | "fieldError" | "labelPosition" | "variant"
> &
	ReturnType<typeof getFieldAppearance> & {
		ref?: React.RefObject<TextInput | null>;
	}) => {
	const [focus, setFocus] = React.useState(autoFocus ?? false);
	const slots = input({
		color,
		labelPlacement,
		size,
		isInvalid,
		multiline,
		variant,
	});
	const labelElement = label ? (
		<Label>
			<Text className={slots.label()}>{label}</Text>
		</Label>
	) : null;
	const shouldRenderClearable = isClearable && Platform.OS !== "ios";
	return (
		<View onPress={onPress} className={slots.outer({ className })}>
			<TextField
				isRequired={isRequired}
				isDisabled={isDisabled}
				isInvalid={isInvalid}
				className={slots.base()}
			>
				{labelPlacement === "inside" ? null : labelElement}
				<View className="flex-1 shrink-0">
					<View
						className={slots.wrapper({
							class: focus
								? focusedWrapper[variant ?? "flat"][color ?? "default"]
								: undefined,
						})}
					>
						{labelPlacement === "inside" ? labelElement : null}
						<View className={slots.innerWrapper()}>
							{startContent ? (
								<View className={slots.sideContent({ className: "pr-1.5" })}>
									{startContent}
								</View>
							) : null}
							<InputRaw
								ref={ref}
								aria-label={ariaLabel}
								placeholder={placeholder}
								multiline={multiline}
								numberOfLines={4}
								value={value}
								readOnly={isReadOnly}
								onChangeText={onValueChange}
								defaultValue={defaultValue}
								className={slots.input({ className: inputClassName })}
								clearButtonMode={isClearable ? "while-editing" : undefined}
								onBlur={() => {
									onBlur?.();
									setFocus(false);
								}}
								onFocus={() => {
									onFocus?.();
									setFocus(true);
								}}
								onPressIn={() => onPress?.()}
								onKeyPress={(e) => onKeyPress?.(e.nativeEvent.key)}
								autoComplete={autoComplete}
								autoFocus={autoFocus}
								autoCapitalize={autoCapitalize}
								{...(type === undefined ? {} : keyboardTypeMapping[type])}
							/>
							{endContent || shouldRenderClearable ? (
								<View className={slots.sideContent({ className: "pl-1.5" })}>
									{shouldRenderClearable ? (
										<Icon
											name="close"
											className="size-6"
											onClick={() => onValueChange?.("")}
										/>
									) : null}
									{endContent}
								</View>
							) : null}
						</View>
					</View>
					{description ? (
						<Description>
							<Text className={slots.description()}>{description}</Text>
						</Description>
					) : null}
					{errorMessage ? (
						<FieldError>
							<Text>{errorMessage}</Text>
						</FieldError>
					) : null}
				</View>
			</TextField>
		</View>
	);
};

export const Input: React.FC<Props> = ({
	fieldError,
	mutation,
	ref,
	endContent,
	type,
	continuousMutations,
	labelPosition,
	variant,
	...props
}) => {
	const innerRef = React.useRef<TextInput>(null);
	React.useImperativeHandle(
		ref,
		() => ({
			focus: () => innerRef.current?.focus(),
			blur: () => innerRef.current?.blur(),
		}),
		[],
	);
	const passwordVisibilityProps = usePasswordVisibility({
		type,
		endContent,
	});
	const mutationErrorProps = useMutationErrors({
		isDisabled: props.isDisabled,
		color: props.color,
		description: props.description,
		mutation,
		fieldError,
		continuousMutations,
	});
	return (
		<InnerInput
			ref={innerRef}
			{...props}
			{...getFieldAppearance(labelPosition, variant)}
			{...passwordVisibilityProps}
			{...mutationErrorProps}
		/>
	);
};
