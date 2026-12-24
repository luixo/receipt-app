import type { TypographyProps } from "@heroui/react";

export type MaybeText = string | number | undefined;

export type Props = {
	className?: string;
	children?: MaybeText | MaybeText[];
	variant?: TypographyProps["type"];
	testID?: string;
};

export const getHeadingProps = (variant: Props["variant"]) =>
	variant?.startsWith("h")
		? { role: "heading" as const, "aria-level": Number(variant.slice(1)) }
		: undefined;
