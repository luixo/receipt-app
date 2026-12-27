import { tv } from "tailwind-variants";

import type { Props } from "~components/badge";
import { Text } from "~components/text";
import { View } from "~components/view";

const badge = tv({
	slots: {
		base: "relative self-start",
		badge:
			"absolute top-0 right-0 z-10 box-border min-h-icon min-w-icon translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-(length:--stroke-strong) border-background font-medium",
	},
	variants: {
		color: {
			default: {
				badge: "bg-default text-default-foreground",
			},
			success: {
				badge: "bg-success text-success-foreground",
			},
			danger: {
				badge: "bg-danger text-danger-foreground",
			},
			warning: {
				badge: "bg-warning text-warning-foreground",
			},
			accent: {
				badge: "bg-accent text-accent-foreground",
			},
		},
		chars: {
			none: {
				badge: "size-icon-sm",
			},
			one: {
				badge: "size-icon",
			},
			many: {
				badge: "px-inset-2xs",
			},
		},
	},
});

export const Badge: React.FC<Props> = ({
	content: rawContent,
	color,
	isInvisible,
	children,
	className,
}) => {
	const content = rawContent === undefined ? "" : String(rawContent);
	const slots = badge({
		color,
		chars:
			content.length === 0 ? "none" : content.length === 1 ? "one" : "many",
	});
	return (
		<View className={slots.base()}>
			{children}
			{isInvisible ? null : (
				<View className={slots.badge({ className })}>
					{content ? <Text variant="body-sm">{content}</Text> : null}
				</View>
			)}
		</View>
	);
};
