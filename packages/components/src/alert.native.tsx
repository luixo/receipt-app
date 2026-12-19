import type React from "react";

import { Alert as AlertRaw } from "heroui-native/alert";

import type { Props } from "./alert.base";

export const Alert: React.FC<Props> = ({
	title,
	description,
	children,
	...props
}) => (
	<AlertRaw {...props}>
		<AlertRaw.Indicator />
		<AlertRaw.Content>
			<AlertRaw.Title>{title}</AlertRaw.Title>
			<AlertRaw.Description>{description}</AlertRaw.Description>
			{children}
		</AlertRaw.Content>
	</AlertRaw>
);
