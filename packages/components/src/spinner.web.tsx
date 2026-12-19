import type React from "react";

import { Spinner as SpinnerRaw } from "@heroui/react";

export type Props = {
	size?: "sm" | "md" | "lg";
	className?: string;
};

export const Spinner: React.FC<Props> = (props) => (
	<SpinnerRaw color="current" {...props} />
);
