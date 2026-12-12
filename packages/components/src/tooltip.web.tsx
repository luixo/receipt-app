import type React from "react";

import { Tooltip as TooltipRaw } from "@heroui/react";
import type { Placement } from "react-aria";

import type { ViewReactNode } from "~components/view.web";

export type Props = {
	content: React.ReactNode;
	placement?: Placement;
	isDisabled?: boolean;
	className?: string;
	children?: ViewReactNode;
	skipMobile?: boolean;
};
export const Tooltip: React.FC<Props> = ({
	content,
	placement,
	isDisabled,
	className,
	children,
}) =>
	isDisabled ? (
		children
	) : (
		<TooltipRaw>
			<TooltipRaw.Trigger>{children}</TooltipRaw.Trigger>
			<TooltipRaw.Content placement={placement} className={className}>
				{content}
			</TooltipRaw.Content>
		</TooltipRaw>
	);
