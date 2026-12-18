import React from "react";

import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";

type Props = {
	title: string;
	children: React.ComponentProps<typeof View>["children"];
	wrapperClassName?: string;
	className?: string;
};

export const Group: React.FC<Props> = ({
	title,
	children,
	wrapperClassName,
	className,
}) => (
	<View
		testID={`showcase-group-${title}`}
		className={cn("flex gap-2", wrapperClassName)}
	>
		<Text variant="h2">{title}</Text>
		<View className={cn("flex gap-3", className)}>{children}</View>
	</View>
);

export const Section: React.FC<Props> = ({
	title,
	children,
	wrapperClassName,
	className,
}) => (
	<View
		testID={`showcase-section-${title}`}
		className={cn("flex gap-1", wrapperClassName)}
	>
		<Text variant="h3">{title}</Text>
		<View className={cn("flex gap-2", className)}>{children}</View>
	</View>
);
