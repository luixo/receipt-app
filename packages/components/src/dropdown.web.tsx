import type React from "react";

import {
	DropdownItem,
	DropdownMenu,
	Dropdown as DropdownRaw,
	DropdownTrigger,
} from "@heroui/dropdown";

type ItemProps = React.PropsWithChildren<{
	key: string;
	className?: string;
	onPress?: () => void;
}>;

export type Props = React.PropsWithChildren<{
	items: ItemProps[];
	testID?: string;
}>;

export const Dropdown: React.FC<Props> = ({ children, items, testID }) => (
	<DropdownRaw data-testid={testID}>
		<DropdownTrigger>{children}</DropdownTrigger>
		<DropdownMenu
			items={items}
			onAction={(key) => items.find((item) => item.key === key)?.onPress?.()}
		>
			{({ key, className, children: content }) => (
				<DropdownItem key={key} className={className}>
					{content}
				</DropdownItem>
			)}
		</DropdownMenu>
	</DropdownRaw>
);
