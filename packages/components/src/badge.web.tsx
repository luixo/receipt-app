import type React from "react";

import { useBadge } from "@heroui/react";

import type { MaybeText } from "~components/text.web";
import type { ViewReactNode } from "~components/view.web";

export type Props = {
	color: "accent" | "default" | "success" | "warning" | "danger";
	content?: MaybeText;
	children: ViewReactNode;
	isInvisible?: boolean;
	className?: string;
	testID?: string;
};

export const Badge: React.FC<Props> = ({
	color,
	content = "",
	isInvisible,
	testID = "badge",
	children,
	className,
	...triggerProps
}) => {
	const { slots, getBadgeProps } = useBadge({
		color: color === "accent" ? "primary" : color,
		placement: "top-right",
		size: "lg",
		content,
		children,
		className,
	});
	return (
		<div className={slots.base()}>
			{children}
			{isInvisible ? null : (
				<span {...getBadgeProps()} {...triggerProps} data-testid={testID}>
					{content}
				</span>
			)}
		</div>
	);
};
