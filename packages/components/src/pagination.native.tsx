import type React from "react";

import { tv } from "tailwind-variants";

import { Icon } from "~components/icons";
import type { Props } from "~components/pagination";
import { Text } from "~components/text";
import { View } from "~components/view";

import { getPaginationItems } from "./pagination.base";

const pagination = tv({
	slots: {
		base: "overflow-x-scroll p-inset-xs",
		wrapper: "flex flex-row gap-2xs rounded-md",
		item: "box-border flex h-10 min-w-10 items-center justify-center truncate rounded-md border-(length:--stroke-strong) border-default bg-transparent text-foreground shadow-xs",
	},
	variants: {
		isDisabled: {
			true: { item: "pointer-events-none text-muted" },
		},
		isSelected: {
			true: { item: "border-accent bg-accent text-accent-foreground" },
		},
	},
});

export const Pagination: React.FC<Props> = (props) => {
	const slots = pagination();
	return (
		<View
			role="navigation"
			className={slots.base({ className: props.className })}
		>
			<View className={slots.wrapper()}>
				{getPaginationItems(props).map(({ type, target, isDisabled }) => (
					<View
						key={`${type}-${target}`}
						role="button"
						className={slots.item({
							isDisabled,
							isSelected: type === "page" && target === props.page,
						})}
						onPress={isDisabled ? undefined : () => props.onChange?.(target)}
					>
						{type === "page" ? (
							<Text>{target}</Text>
						) : type === "jump" ? (
							<Icon name="ellipsis" className="size-icon-sm" />
						) : (
							<Icon
								name="chevron-down"
								className={
									type === "previous"
										? "size-icon-sm rotate-90"
										: "size-icon-sm -rotate-90"
								}
							/>
						)}
					</View>
				))}
			</View>
		</View>
	);
};
