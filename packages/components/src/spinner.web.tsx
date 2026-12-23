import type React from "react";

import { Spinner as SpinnerRaw } from "@heroui/react";

export type Props = {
	size?: "xs" | "sm" | "md" | "lg";
	className?: string;
};

export const Spinner: React.FC<Props> = ({ size, className }) => (
	<SpinnerRaw
		className={className}
		size={size === "xs" ? "sm" : size}
		classNames={size === "xs" ? { wrapper: "size-3" } : undefined}
	/>
);
