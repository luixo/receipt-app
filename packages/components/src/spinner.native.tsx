import React from "react";

import { Spinner as SpinnerRaw } from "heroui-native/spinner";
import { useResolveClassNames } from "uniwind";

import type { Props } from "./spinner";
import { TextClassContext } from "./text.native";
import { cn } from "./utils";

export const Spinner: React.FC<Props> = ({ className, size }) => {
	const textClass = React.use(TextClassContext);
	const { color } = useResolveClassNames(
		cn(className ?? "text-foreground", textClass),
	);
	return (
		<SpinnerRaw
			color={typeof color === "string" ? color : undefined}
			size={size === "xs" ? "sm" : size}
		/>
	);
};
