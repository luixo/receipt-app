import type React from "react";

import {
	AvatarGroup as AvatarGroupRaw,
	Avatar as AvatarRaw,
} from "@heroui/react";

import { BeamAvatar } from "~components/beam-avatar";
import { cn } from "~components/utils";

const avatarComponents: React.ComponentProps<typeof BeamAvatar>["components"] =
	{
		// Bypass AvatarGroup's initials padding and Button's icon size and margins.
		Svg: (props) => (
			<svg className="absolute inset-0 m-0 size-full" {...props} />
		),
		Rect: (props) => <rect {...props} />,
		G: (props) => <g {...props} />,
		Path: (props) => <path {...props} />,
		Filter: (props) => <filter {...props} />,
		FeColorMatrix: (props) => <feColorMatrix {...props} />,
	};

export type Props = {
	size?: "sm" | "md" | "lg";
	className?: string;
	dimmed?: boolean;
	fallback?: React.ReactNode;
	image?: {
		url: string;
		alt: string;
	};
	hashId?: string;
	onPress?: () => void;
	testID?: string;
};

export const Avatar: React.FC<Props> = ({
	className,
	dimmed,
	fallback,
	image,
	hashId,
	onPress,
	testID = "user-avatar",
	...props
}) => (
	<AvatarRaw
		{...props}
		className={cn("shrink-0 bg-transparent", dimmed && "grayscale", className)}
		onClick={onPress}
		data-testid={testID}
	>
		{image ? <AvatarRaw.Image src={image.url} alt={image.alt} /> : null}
		<AvatarRaw.Fallback className="size-full">
			{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
			{fallback || (
				<BeamAvatar
					name={hashId ?? "unknown"}
					components={avatarComponents}
					dimmed={dimmed}
				/>
			)}
		</AvatarRaw.Fallback>
	</AvatarRaw>
);

export type GroupContext = {
	size?: Props["size"];
};

export type GroupProps = GroupContext &
	React.PropsWithChildren<{
		max?: number;
		className?: string;
	}>;

export const AvatarGroup: React.FC<GroupProps> = ({ max = 5, ...props }) => (
	<AvatarGroupRaw max={max} {...props} />
);
