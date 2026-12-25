import type React from "react";

import { Text } from "~components/text";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

type Props = {
	title: string;
	startContent?: ViewReactNode;
	endContent?: ViewReactNode;
	children?: ViewReactNode;
} & Omit<React.ComponentProps<typeof View>, "children">;

export const EmptyCard: React.FC<Props> = ({
	title,
	children,
	startContent,
	endContent,
	className,
	...props
}) => (
	<View
		{...props}
		className={cn("m-xs gap-md self-center sm:m-xl md:max-w-lg", className)}
		testID="empty-card"
	>
		{startContent}
		<Text variant="h2" className="text-center">
			{title}
		</Text>
		{children}
		{endContent}
	</View>
);
