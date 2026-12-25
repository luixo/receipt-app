import React from "react";

import { Popover } from "heroui-native/popover";

import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { TextClassContext } from "~components/text.native";
import { cn } from "~components/utils";
import { View } from "~components/view";

import type { Props } from "./tooltip";

export const Tooltip: React.FC<Props> = ({
	children,
	content,
	className,
	isDisabled,
	skipMobile,
}) => {
	const textContext = React.use(TextClassContext);
	if (skipMobile) {
		return children;
	}
	return (
		<Popover isDisabled={isDisabled}>
			<Popover.Trigger asChild isDisabled={isDisabled}>
				<View className="flex-row items-center gap-2xs">
					{children}
					{isDisabled ? null : <Icon name="info" className="size-icon-sm" />}
				</View>
			</Popover.Trigger>
			<Popover.Portal>
				<TextClassContext value={textContext}>
					<Popover.Overlay />
					<Popover.Content
						presentation="popover"
						className={cn("px-inset-sm py-inset-2xs", className)}
					>
						{typeof content === "string" ? <Text>{content}</Text> : content}
					</Popover.Content>
				</TextClassContext>
			</Popover.Portal>
		</Popover>
	);
};
