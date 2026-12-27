import type React from "react";

import type { TypographyProps } from "@heroui/react";
import { Typography } from "@heroui/react";
import { TextContext } from "react-aria-components/Text";

import { cn } from "~components/utils";

import type { Props } from "./text.base";
import { getHeadingProps } from "./text.base";

export type { MaybeText, Props } from "./text.base";

// Body text also appears inside links, buttons and labels.
const renderSpan: TypographyProps["render"] = ({ children, ...props }) => (
	<span {...props}>{children}</span>
);

export const Text: React.FC<Props> = ({
	className,
	variant = "body",
	testID,
	children,
}) => {
	const isBody = variant.startsWith("body");
	return (
		// Field suffixes and other inline text don't occupy React Aria's description slot.
		<TextContext value={null}>
			<Typography
				{...getHeadingProps(variant)}
				type={variant}
				render={isBody ? renderSpan : undefined}
				className={cn(isBody && "text-inherit", className)}
				data-testid={testID}
			>
				{children}
			</Typography>
		</TextContext>
	);
};
