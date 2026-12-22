import type React from "react";

import { Avatar } from "~components/avatar";
import type { Props as AvatarProps } from "~components/avatar";
import { cn } from "~components/utils";

export type Props = {
	avatarProps?: AvatarProps;
	name: React.ReactElement | string;
	description?: React.ReactElement | string;
	testID?: string;
	className?: string;
	onPress?: () => void;
};

export const User: React.FC<Props> = ({
	avatarProps,
	testID,
	onPress,
	...props
}) => {
	const Component = onPress ? "button" : "div";
	return (
		<Component
			{...(onPress ? { type: "button" as const } : {})}
			aria-label={
				onPress && typeof props.name === "string" ? props.name : undefined
			}
			onClick={onPress}
			data-testid={testID}
			className={cn("relative flex items-center gap-2", props.className)}
		>
			<Avatar {...avatarProps} aria-hidden={!avatarProps?.onPress} />
			<div className="min-w-0 wrap-anywhere">
				<div className="text-sm">{props.name}</div>
				{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
				{props.description ? (
					<div className="text-xs text-foreground-400">{props.description}</div>
				) : null}
			</div>
		</Component>
	);
};
