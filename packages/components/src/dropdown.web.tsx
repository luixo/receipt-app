import type React from "react";

import { Dropdown as DropdownRaw } from "@heroui/react";

type ItemProps = React.PropsWithChildren<{
	key: string;
	className?: string;
	onPress?: () => void;
}>;

export type Props = React.PropsWithChildren<{
	items: ItemProps[];
}>;

export const Dropdown: React.FC<Props> = ({ children, items }) => (
	<DropdownRaw>
		{children}
		<DropdownRaw.Popover>
			<DropdownRaw.Menu items={items}>
				{({ key, onPress, ...itemProps }) => (
					<DropdownRaw.Item
						id={key}
						onAction={onPress}
						textValue={
							typeof itemProps.children === "string" ? itemProps.children : key
						}
						{...itemProps}
					/>
				)}
			</DropdownRaw.Menu>
		</DropdownRaw.Popover>
	</DropdownRaw>
);
