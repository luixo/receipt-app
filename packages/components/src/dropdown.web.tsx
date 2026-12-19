import type React from "react";

import { Dropdown as DropdownRaw } from "@heroui/react";

type ItemProps = React.PropsWithChildren<{
	key: string;
	textValue?: string;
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
				{({ key, className, children: content, textValue, onPress }) => (
					<DropdownRaw.Item
						id={key}
						className={className}
						onAction={onPress}
						textValue={
							textValue ?? (typeof content === "string" ? content : key)
						}
					>
						{content}
					</DropdownRaw.Item>
				)}
			</DropdownRaw.Menu>
		</DropdownRaw.Popover>
	</DropdownRaw>
);
