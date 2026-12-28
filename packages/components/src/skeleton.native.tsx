import React from "react";
import { useWindowDimensions } from "react-native";

import { Skeleton as SkeletonRaw } from "heroui-native/skeleton";
import { typographyClassNames } from "heroui-native/text";
import { useResolveClassNames } from "uniwind";

import type { Props, TextBarProps } from "./skeleton.web";
import { TextClassContext } from "./text.native";
import { cn } from "./utils";

export const Skeleton: React.FC<Props> = ({ className, testID }) => (
	<SkeletonRaw className={className} testID={testID} />
);

export const SkeletonTextBar: React.FC<TextBarProps> = ({
	variant = "body",
	className,
	testID,
}) => {
	const inherited = React.use(TextClassContext);
	const { fontScale } = useWindowDimensions();
	const { fontSize } = useResolveClassNames(
		typographyClassNames.root({
			type: variant,
			className: cn(inherited, className),
		}),
	);
	return (
		<SkeletonRaw
			className="rounded-sm"
			style={{
				height: typeof fontSize === "number" ? fontSize * fontScale : "100%",
			}}
			testID={testID}
		/>
	);
};
