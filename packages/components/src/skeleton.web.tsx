import type React from "react";

import { Skeleton as SkeletonRaw, typographyVariants } from "@heroui/react";

import type { Props as TextProps } from "./text.base";
import { cn } from "./utils";

export type Props = {
	className?: string;
	testID?: string;
};

export const Skeleton: React.FC<Props> = ({
	className,
	testID = "skeleton",
}) => <SkeletonRaw className={className} data-testid={testID} />;

export type TextBarProps = Props & Pick<TextProps, "variant">;

export const SkeletonTextBar: React.FC<TextBarProps> = ({
	variant = "body",
	className,
	testID,
}) => (
	<Skeleton
		className={cn(
			typographyVariants({ type: variant }).base(),
			className,
			"h-[1em] rounded-sm",
		)}
		testID={testID}
	/>
);
