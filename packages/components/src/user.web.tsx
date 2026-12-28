import type React from "react";

import { Avatar } from "~components/avatar";
import { cn } from "~components/utils";

import type { Props } from "./user.base";
import { UserDetails } from "./user.base";

export type { Props } from "./user.base";

export const User: React.FC<Props> = ({
	avatarProps,
	name,
	description,
	testID,
	className,
	onPress,
}) => {
	const Component = onPress ? "button" : "div";
	return (
		<Component
			{...(onPress ? { type: "button" as const } : {})}
			aria-label={onPress && typeof name === "string" ? name : undefined}
			onClick={onPress}
			data-testid={testID}
			className={cn("relative flex items-center gap-xs", className)}
		>
			<Avatar
				{...avatarProps}
				size={avatarProps?.size ?? "lg"}
				aria-hidden={!avatarProps?.onPress}
			/>
			<span className="flex min-w-0 flex-col wrap-anywhere">
				<UserDetails
					name={name}
					description={description}
					avatarProps={avatarProps}
				/>
			</span>
		</Component>
	);
};
