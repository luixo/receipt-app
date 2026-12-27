import React from "react";

import { Alert as AlertRaw } from "@heroui/react";

import type { Props } from "./alert.base";

export const Alert: React.FC<Props> = ({
	title,
	description,
	children,
	testID,
	...props
}) => {
	const descriptionId = React.useId();
	return (
		<AlertRaw
			{...props}
			role="alert"
			aria-label={title}
			aria-describedby={descriptionId}
			data-testid={testID}
		>
			<AlertRaw.Indicator />
			<AlertRaw.Content className="min-w-0 wrap-anywhere">
				<AlertRaw.Title>{title}</AlertRaw.Title>
				<div className="flex flex-col items-start gap-xs">
					<AlertRaw.Description id={descriptionId}>
						{description}
					</AlertRaw.Description>
					{children}
				</div>
			</AlertRaw.Content>
		</AlertRaw>
	);
};
