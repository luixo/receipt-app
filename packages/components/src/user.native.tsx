import type React from "react";

import { Avatar } from "~components/avatar";
import type { Props } from "~components/user";
import { cn } from "~components/utils";
import { View } from "~components/view";

import { UserDetails } from "./user.base";

export const User: React.FC<Props> = ({
	avatarProps,
	name,
	description,
	testID,
	className,
	onPress,
}) => (
	<View
		className={cn("flex flex-row items-center gap-xs", className)}
		onPress={onPress}
		testID={testID}
	>
		<Avatar {...avatarProps} />
		<View className="shrink">
			<UserDetails
				name={name}
				description={description}
				avatarProps={avatarProps}
			/>
		</View>
	</View>
);
