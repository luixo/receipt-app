import type React from "react";

export type Props = {
	variant?: "primary" | "secondary";
	className?: string;
	isSelected?: boolean;
	onValueChange?: (nextSelected: boolean) => void;
	isIndeterminate?: boolean;
	isDisabled?: boolean;
	icon?:
		| React.ReactNode
		| ((state: {
				isSelected: boolean;
				isIndeterminate: boolean;
		  }) => React.ReactNode);
	children?: string;
	testID?: string;
};
