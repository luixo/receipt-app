import type React from "react";

import { Checkbox as CheckboxRaw } from "heroui-native/checkbox";

import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { TextWrapper } from "~components/text.native";
import { View } from "~components/view";

import type { Props } from "./checkbox.base";

export const Checkbox: React.FC<Props> = ({
	onValueChange,
	isIndeterminate = false,
	variant,
	icon,
	children,
	isDisabled,
	className,
	testID = "checkbox",
	isSelected = false,
}) => (
	<View
		className="flex flex-row items-center gap-xs"
		onPress={
			isDisabled
				? undefined
				: () => {
						onValueChange?.(!isSelected);
					}
		}
	>
		<CheckboxRaw
			testID={testID}
			isSelected={isIndeterminate || isSelected}
			isDisabled={isDisabled}
			onSelectedChange={onValueChange}
			variant={variant}
		>
			<TextWrapper className={className}>
				<CheckboxRaw.Indicator className={className}>
					{typeof icon === "function"
						? icon({ isSelected, isIndeterminate })
						: (icon ??
							(isIndeterminate ? (
								<Icon
									name="minus"
									className="size-icon-sm text-accent-foreground"
								/>
							) : null))}
				</CheckboxRaw.Indicator>
			</TextWrapper>
		</CheckboxRaw>
		{children ? (
			<Text className={isDisabled ? "opacity-50" : undefined}>{children}</Text>
		) : null}
	</View>
);
