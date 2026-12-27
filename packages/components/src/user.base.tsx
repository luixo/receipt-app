import type React from "react";

import type { Props as AvatarProps } from "~components/avatar";
import { Text } from "~components/text";

export type Props = {
	avatarProps?: AvatarProps;
	name: React.ReactElement | string;
	description?: React.ReactElement | string;
	testID?: string;
	className?: string;
	onPress?: () => void;
};

export const UserDetails: React.FC<Pick<Props, "name" | "description">> = ({
	name,
	description,
}) => (
	<>
		{typeof name === "string" ? <Text variant="body-sm">{name}</Text> : name}
		{typeof description === "string" && description ? (
			<Text variant="body-xs" className="text-muted">
				{description}
			</Text>
		) : (
			description
		)}
	</>
);
