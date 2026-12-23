import type React from "react";

import { Badge as BadgeRaw } from "@heroui/react";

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
	...props
}) => (
	<BadgeRaw
		color={color === "accent" ? "primary" : color}
		placement="top-right"
		size="lg"
		content={content}
		isDot={content === ""}
		isInvisible={isInvisible}
		aria-hidden={isInvisible}
		data-testid={testID}
		{...props}
	/>
);
