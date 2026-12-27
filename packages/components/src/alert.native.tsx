import type React from "react";

import { Alert as AlertRaw } from "heroui-native/alert";

import { View } from "~components/view";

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
			<View className="items-start gap-xs">
				<AlertRaw.Description>{description}</AlertRaw.Description>
				{children}
			</View>
		</AlertRaw.Content>
	</AlertRaw>
);
