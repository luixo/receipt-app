import React from "react";

import { Button as ButtonRaw, buttonClassNames } from "heroui-native/button";

import { Spinner } from "~components/spinner";
import { TextWrapper } from "~components/text.native";
import { cn } from "~components/utils";
import { View } from "~components/view";

import type { ButtonGroupProps, ButtonProps } from "./button.base";
import { FormContext, formHandlersById } from "./form.native";

const ButtonGroupProvider = React.createContext<Pick<
	ButtonProps,
	"size" | "variant" | "isDisabled" | "fullWidth"
> | null>(null);

const ButtonGroupIndexContent = React.createContext<{
	index: number;
	total: number;
}>({ index: 0, total: 0 });

const getButtonClassName = (
	props: ButtonProps,
	group: Partial<ButtonProps>,
	child: { index: number; total: number },
) =>
	cn(
		(props.fullWidth ?? group.fullWidth) && "w-full",
		child.total > 0 && child.index > 0 && "rounded-l-none",
		child.total > 0 && child.index < child.total - 1 && "rounded-r-none",
		props.className,
	);

export const Button: React.FC<ButtonProps> = (props) => {
	const {
		children,
		onPress: onPressRaw,
		type,
		form,
		size,
		variant,
		fullWidth,
		isDisabled: isDisabledRaw,
		isIconOnly,
		className: rawClassName,
		isPending,
		startContent,
		endContent,
		...viewProps
	} = props;
	const formContext = React.use(FormContext);
	const groupContext = React.use(ButtonGroupProvider);
	const sureGroupContext = groupContext || {};
	const childContext = React.use(ButtonGroupIndexContent);
	const onPress = React.useCallback(() => {
		if (type === "submit") {
			if (form) {
				formHandlersById[form]?.();
			} else {
				formContext.submitHandler();
			}
		}
		onPressRaw?.();
	}, [onPressRaw, formContext, type, form]);
	const buttonVariant = variant ?? sureGroupContext.variant;
	const isDisabled =
		isPending || (isDisabledRaw ?? sureGroupContext.isDisabled);
	const className = getButtonClassName(
		{ fullWidth, className: rawClassName },
		sureGroupContext,
		childContext,
	);
	return (
		<ButtonRaw
			size={size ?? sureGroupContext.size}
			variant={buttonVariant}
			isDisabled={isDisabled}
			isIconOnly={isIconOnly}
			onPress={isDisabled ? undefined : onPress}
			feedbackVariant="scale-ripple"
			className={className}
			{...viewProps}
		>
			<TextWrapper className={className}>
				{startContent}
				{isPending ? (
					<Spinner
						size="sm"
						className={buttonClassNames.label({ variant: buttonVariant })}
					/>
				) : null}
				{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
				{isIconOnly && (isPending || !children) ? null : typeof children ===
						"string" ||
				  // The only way to find that out
				  // oxlint-disable-next-line react/no-react-children
				  React.Children.toArray(children).every(
						(child) => typeof child === "string",
				  ) ? (
					<ButtonRaw.Label>{children}</ButtonRaw.Label>
				) : (
					children
				)}
				{endContent}
			</TextWrapper>
		</ButtonRaw>
	);
};

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
	size,
	variant,
	isDisabled,
	fullWidth,
	className,
	children,
}) => {
	// oxlint-disable-next-line react/no-react-children
	const totalChildren = React.Children.count(children);
	const buttonGroupContext = React.useMemo(
		() => ({
			size,
			variant,
			isDisabled,
			fullWidth,
		}),
		[size, variant, isDisabled, fullWidth],
	);
	return (
		<View className={cn("flex-row", fullWidth && "w-full", className)}>
			<ButtonGroupProvider value={buttonGroupContext}>
				{/* oxlint-disable-next-line react/no-react-children */}
				{React.Children.map(children, (child, index) => (
					// oxlint-disable-next-line react/jsx-no-constructed-context-values
					<ButtonGroupIndexContent value={{ index, total: totalChildren }}>
						{child}
					</ButtonGroupIndexContent>
				))}
			</ButtonGroupProvider>
		</View>
	);
};
