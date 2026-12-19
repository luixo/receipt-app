import React from "react";

import { Typography } from "heroui-native/text";

import { cn } from "~components/utils";

import type { Props } from "./text";
import { getHeadingProps } from "./text.base";

export const TextClassContext = React.createContext<string | undefined>(
	undefined,
);

export const Text: React.FC<Props> = ({
	className,
	variant,
	testID,
	children,
}) => {
	const textClass = React.use(TextClassContext);
	const finalClassName = cn(textClass, className);
	const shouldTruncate = finalClassName.includes("truncate");
	return (
		<Typography
			{...getHeadingProps(variant)}
			type={variant}
			className={cn(finalClassName, shouldTruncate ? "shrink" : undefined)}
			testID={testID}
			truncate={shouldTruncate}
		>
			{children}
		</Typography>
	);
};

const prefixes = [
	/^font-/,
	/^text-/,
	/^leading-/,
	/^tracking-/,
	/^placeholder-/,
	/^decoration-/,
	/^underline-offset-/,
	/^decoration-/,
	/^text-shadow/,
	/^whitespace-/,
	/^break-/,
	/^hyphens-/,
];
const matches = new Set([
	"underline",
	"overline",
	"line-through",
	"no-underline",
	"italic",
	"not-italic",
	"uppercase",
	"lowercase",
	"capitalize",
	"normal-case",
	"truncate",
	"text-ellipsis",
	"text-clip",
	"normal-nums",
	"ordinal",
	"slashed-zero",
	"lining-nums",
	"oldstyle-nums",
	"proportional-nums",
	"tabular-nums",
	"diagonal-fractions",
	"stacked-fractions",
]);

export const TextWrapper: React.FC<
	React.PropsWithChildren<{ className?: string }>
> = ({ children, className }) => {
	const styles = (className || "")
		.trim()
		.split(" ")
		.filter((classNameElement) => {
			// Pass only text-related non-inheritable props to the context
			const reason = classNameElement.trim().split(":").at(-1)?.trim();
			if (!reason) {
				return undefined;
			}
			return (
				matches.has(reason) || prefixes.some((prefix) => prefix.exec(reason))
			);
		});
	if (styles.length === 0) {
		return children;
	}
	const previousContext = React.use(TextClassContext);
	const nextContext = cn(previousContext, styles.join(" "));
	return <TextClassContext value={nextContext}>{children}</TextClassContext>;
};
