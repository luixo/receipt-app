import type React from "react";

import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

type Props = {
	aside?: ViewReactNode;
	startContent?: ViewReactNode;
	endContent?: ViewReactNode;
	children?: string;
} & Omit<React.ComponentProps<typeof View>, "children">;

export const PageHeader: React.FC<Props> = ({
	aside,
	startContent,
	endContent,
	children,
	...props
}) => (
	<View className="flex-row flex-wrap justify-between gap-md">
		<View
			className={cn(
				"flex-1 flex-row items-center gap-md",
				endContent && "max-sm:gap-xs",
			)}
			{...props}
		>
			{startContent}
			{children ? (
				<Text
					variant="h1"
					className={cn("shrink wrap-anywhere", endContent && "max-sm:text-xl")}
				>
					{children}
				</Text>
			) : null}
			{endContent}
		</View>
		<View
			className="ml-auto shrink-0 flex-row gap-xs self-end"
			testID="header-aside"
		>
			{aside}
		</View>
	</View>
);

export const SkeletonPageHeader: React.FC<
	Omit<React.ComponentProps<typeof PageHeader>, "children"> & {
		sampleText: React.ComponentProps<typeof SkeletonText>["sample"];
	}
> = ({ startContent, endContent, sampleText, ...props }) => (
	<PageHeader
		{...props}
		endContent={endContent}
		startContent={
			<>
				{startContent}
				<SkeletonText
					variant="h1"
					sample={sampleText}
					textClassName={endContent ? "max-sm:text-xl" : undefined}
				/>
			</>
		}
	/>
);
