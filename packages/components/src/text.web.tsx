import type React from "react";

import { cn } from "~components/utils";

import type { Props } from "./text.base";
import { getHeadingProps } from "./text.base";

export type { MaybeText, Props } from "./text.base";

const variants = {
	span: ["span", "text-base font-normal"],
	h1: ["h1", "text-4xl font-extrabold tracking-tight"],
	h2: ["h2", "text-3xl font-semibold tracking-tight"],
	h3: ["h3", "text-2xl font-semibold tracking-tight"],
	h4: ["h4", "text-xl font-semibold tracking-tight"],
	h5: ["h5", "text-lg font-semibold tracking-tight"],
	h6: ["h6", "text-base font-semibold tracking-tight"],
	body: ["p", "text-base font-normal"],
	"body-sm": ["p", "text-sm font-normal"],
	"body-xs": ["p", "text-xs font-normal"],
	code: ["code", "relative rounded-sm font-mono text-sm font-semibold"],
} as const;

export const Text: React.FC<Props> = ({
	className,
	variant,
	testID,
	children,
}) => {
	const [Variant, styles] = variants[variant ?? "span"];
	return (
		<Variant
			{...getHeadingProps(variant)}
			className={cn("m-0 font-sans", styles, className)}
			data-testid={testID}
		>
			{children}
		</Variant>
	);
};
