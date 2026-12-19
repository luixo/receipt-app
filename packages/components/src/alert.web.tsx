import React from "react";

import { Alert as AlertRaw } from "@heroui/react";

import type { Props } from "./alert.base";

export const Alert: React.FC<Props> = ({
	status,
	title,
	description,
	children,
	testID,
	className,
}) => {
	const descriptionId = React.useId();
	return (
		<AlertRaw
			color={status === "accent" ? "primary" : status}
			variant="bordered"
			classNames={{ base: "bg-content1", mainWrapper: "min-w-0 wrap-anywhere" }}
			title={title}
			description={<span id={descriptionId}>{description}</span>}
			aria-label={title}
			aria-describedby={descriptionId}
			className={className}
			data-testid={testID}
		>
			{children}
		</AlertRaw>
	);
};
