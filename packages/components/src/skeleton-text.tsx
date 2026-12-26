import type React from "react";

import { Skeleton } from "~components/skeleton";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";

type Props = {
	className?: string;
	textClassName?: string;
	testID?: string;
	variant?: React.ComponentProps<typeof Text>["variant"];
	sample?: string;
};

// The line sets the height. Only content-sized slots need a width sample.
export const SkeletonText: React.FC<Props> = ({
	className,
	textClassName,
	testID,
	variant,
	sample = "\u00A0",
}) => (
	<View aria-hidden className={cn("relative min-w-0 shrink", className)}>
		<Text variant={variant} className={cn("truncate opacity-0", textClassName)}>
			{sample}
		</Text>
		<Skeleton className="absolute inset-0 rounded-sm" testID={testID} />
	</View>
);
