import React from "react";

import {
	AvatarGroup as AvatarGroupRaw,
	Avatar as AvatarRaw,
	useAvatarGroupContext,
} from "@heroui/avatar";

import { BeamAvatar } from "~components/beam-avatar";
import { cn } from "~components/utils";

const avatarComponents: React.ComponentProps<typeof BeamAvatar>["components"] =
	{
		Svg: (props) => <svg {...props} />,
		Mask: (props) => <mask {...props} />,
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

export const useAvatarProps = ({
	className,
	dimmed,
	fallback,
	image,
	hashId,
	onPress,
	testID = "user-avatar",
	...props
}: Props): React.ComponentProps<typeof AvatarRaw> => {
	const ref = React.useRef<HTMLSpanElement>(null);
	const [actualSize, setActualSize] = React.useState(0);
	React.useEffect(() => {
		if (!ref.current) {
			return;
		}
		setActualSize(Math.max(ref.current.offsetHeight, ref.current.offsetWidth));
		// We calculate actual size depending on the prop
		// oxlint-disable-next-line react/exhaustive-effect-dependencies
	}, [props.size]);
	return {
		...props,
		ref,
		showFallback: true,
		// oxlint-disable-next-line typescript/strict-boolean-expressions
		fallback: fallback || (
			<BeamAvatar
				size={actualSize}
				name={hashId ?? "unknown"}
				components={avatarComponents}
				dimmed={dimmed}
			/>
		),
		imgProps: image
			? {
					alt: image.alt,
					width: actualSize,
					height: actualSize,
				}
			: undefined,
		src: image?.url,
		radius: "full",
		classNames: {
			fallback: "size-full",
			base: cn(
				// The hover=true is needed to remove default translation of avatars in avatar group
				"shrink-0 bg-transparent data-[hover=true]:translate-x-0",
				dimmed ? "grayscale" : undefined,
				className,
			),
		},
		onClick: onPress,
		"data-testid": testID,
	};
};

export const Avatar: React.FC<Props> = (props) => {
	const avatarGroupContext = useAvatarGroupContext();
	return <AvatarRaw {...useAvatarProps({ ...avatarGroupContext, ...props })} />;
};

export type GroupContext = {
	size?: Props["size"];
};

export type GroupProps = GroupContext &
	React.PropsWithChildren<{
		max?: number;
		className?: string;
	}>;

export const AvatarGroup: React.FC<GroupProps> = AvatarGroupRaw;
