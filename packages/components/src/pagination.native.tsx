import type React from "react";

import { tv } from "tailwind-variants";

import { Icon } from "~components/icons";
import type { Props } from "~components/pagination";
import { Text } from "~components/text";
import { View } from "~components/view";

import { getPaginationItems } from "./pagination.base";

const pagination = tv({
	slots: {
		base: "overflow-x-scroll p-2.5",
		wrapper: "flex flex-row gap-1 rounded-medium",
		item: "box-border flex h-10 min-w-10 items-center justify-center truncate rounded-medium border-2 border-default bg-transparent text-foreground shadow-xs",
	},
	variants: {
		isDisabled: {
			true: { item: "pointer-events-none text-default-300" },
		},
		isSelected: {
			true: { item: "border-primary bg-primary light:text-primary-foreground" },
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
							<Icon name="ellipsis" className="size-4" />
						) : (
							<Icon
								name="chevron-down"
								className={
									type === "previous" ? "size-4 rotate-90" : "size-4 -rotate-90"
								}
							/>
						)}
					</View>
				))}
			</View>
		</View>
	);
};
