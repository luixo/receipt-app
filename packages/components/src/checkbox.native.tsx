import type React from "react";

import { Checkbox as CheckboxRaw } from "heroui-native/checkbox";
import { useCSSVariable } from "uniwind";

import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";

import type { Props } from "./checkbox";

const indicatorColors = {
	default: "bg-default",
	primary: "bg-primary",
	secondary: "bg-secondary",
	success: "bg-success",
	warning: "bg-warning",
	danger: "bg-danger",
};

const sizes = {
	sm: { control: "size-5", icon: 14 },
	md: { control: "size-6", icon: 18 },
	lg: { control: "size-7", icon: 24 },
};

export const Checkbox: React.FC<Props> = ({
	onValueChange,
	isIndeterminate,
	color = "primary",
	icon,
	size = "md",
	children,
	isDisabled,
	className,
	isSelected = false,
}) => {
	const foregroundColor = useCSSVariable(`--heroui-foreground`) as string;
	const backgroundColor = useCSSVariable(`--heroui-background`) as string;
	return (
		<View
			className={cn("flex flex-row items-center gap-2", className)}
			onPress={
				isDisabled
					? undefined
					: () => {
							onValueChange?.(!isSelected);
						}
			}
		>
			<CheckboxRaw
				isSelected={isSelected}
				isDisabled={isDisabled}
				onSelectedChange={onValueChange}
				className={cn(
					"border-default bg-transparent",
					isSelected ? "border-none" : "border-2",
					sizes[size].control,
				)}
			>
				<CheckboxRaw.Indicator
					className={indicatorColors[color]}
					iconProps={{
						color:
							color === "danger" || color === "primary"
								? backgroundColor
								: foregroundColor,
						size: sizes[size].icon,
					}}
				>
					{icon ??
						// oxlint-disable-next-line react/jsx-no-literals
						(isIndeterminate ? <Text className="leading-0">-</Text> : null)}
				</CheckboxRaw.Indicator>
			</CheckboxRaw>
			{children ? (
				<Text className={isDisabled ? "opacity-50" : undefined}>
					{children}
				</Text>
			) : null}
		</View>
	);
};
