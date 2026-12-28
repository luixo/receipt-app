import type React from "react";
import { Platform } from "react-native";

import { Input } from "~components/input";
import { SkeletonText } from "~components/skeleton-text";
import { cn } from "~components/utils";
import { View } from "~components/view";

export const SkeletonInput: React.FC<
	Pick<
		React.ComponentProps<typeof Input>,
		"startContent" | "endContent" | "className" | "inputClassName"
	> &
		Pick<React.ComponentProps<typeof SkeletonText>, "sample"> &
		(
			| { multiline: true; "aria-label": string; label?: never }
			| { multiline?: false; "aria-label"?: string; label?: string }
		)
> = ({ startContent, sample, className, ...props }) => {
	const content =
		startContent === undefined ? (
			<SkeletonText sample={sample} variant="body-sm" />
		) : (
			startContent
		);
	if (props.multiline && Platform.OS === "web") {
		return (
			<View className={cn("relative", className)}>
				<Input {...props} isDisabled isReadOnly />
				<View
					pointerEvents="none"
					className="absolute inset-x-inset-sm top-inset-xs"
				>
					{content}
				</View>
			</View>
		);
	}
	return (
		<Input
			{...props}
			className={className}
			isDisabled
			isReadOnly
			startContentClassName={
				startContent === undefined ? "min-w-0 shrink" : undefined
			}
			startContent={content}
		/>
	);
};
