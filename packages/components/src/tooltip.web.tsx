import React from "react";

import { Tooltip as TooltipRaw } from "@heroui/react";

import { InteractiveParentContext } from "~components/interactive-parent-context.web";
import type { ViewReactNode } from "~components/view.web";

export type Props = {
	content: React.ReactNode;
	placement?: React.ComponentProps<typeof TooltipRaw.Content>["placement"];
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
}) => {
	const hasInteractiveParent = React.use(InteractiveParentContext);
	if (isDisabled) {
		return children;
	}
	return (
		<TooltipRaw>
			<TooltipRaw.Trigger
				render={({ role: _role, ...props }) => (
					<div
						{...props}
						tabIndex={hasInteractiveParent ? undefined : props.tabIndex}
					>
						{props.children}
						{hasInteractiveParent ? (
							<div className="sr-only">{content}</div>
						) : null}
					</div>
				)}
			>
				{children}
			</TooltipRaw.Trigger>
			<TooltipRaw.Content placement={placement} className={className}>
				{content}
			</TooltipRaw.Content>
		</TooltipRaw>
	);
};
