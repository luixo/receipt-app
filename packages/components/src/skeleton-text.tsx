import type React from "react";

import { SkeletonTextBar } from "~components/skeleton";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";
import { sample, useRandom } from "~utils/random";

type Props = {
	className?: string;
	textClassName?: string;
	testID?: string;
	variant?: React.ComponentProps<typeof Text>["variant"];
	sample: string | readonly [string, ...string[]];
};

// Keep the bar sized to the sample even when its layout slot stretches.
export const SkeletonText: React.FC<Props> = ({
	className,
	textClassName,
	testID,
	variant,
	sample: examples,
}) => {
	const random = useRandom();
	const text =
		typeof examples === "string" ? examples : sample(examples, 1, random)[0];
	return (
		<View aria-hidden className={cn("min-w-0 shrink items-start", className)}>
			<View className="relative max-w-full">
				<Text
					variant={variant}
					className={cn("truncate opacity-0 web:select-none", textClassName)}
				>
					{text}
				</Text>
				<View className="absolute inset-0 justify-center">
					<SkeletonTextBar
						variant={variant}
						className={textClassName}
						testID={testID}
					/>
				</View>
			</View>
		</View>
	);
};
