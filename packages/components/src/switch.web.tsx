import type React from "react";

import { Switch as SwitchRaw } from "@heroui/react";

export type Props = React.PropsWithChildren<{
	isSelected?: boolean;
	onValueChange?: (value: boolean) => void;
	isDisabled?: boolean;
	isReadOnly?: boolean;
	size?: "sm" | "md" | "lg";
	className?: string;
	"aria-label"?: string;
	thumbIcon?: React.ReactNode;
	thumbClassName?: string;
	testID?: string;
}>;

export const Switch: React.FC<Props> = ({
	thumbClassName,
	testID,
	...props
}) => (
	<SwitchRaw
		{...props}
		classNames={{ thumb: thumbClassName }}
		data-testid={testID}
	/>
);
