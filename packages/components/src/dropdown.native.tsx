import type React from "react";

import { Menu } from "heroui-native/menu";

type DropdownItemProps = React.PropsWithChildren<{
	key: string;
	textValue?: string;
	className?: string;
	onPress?: () => void;
}>;

type DropdownProps = React.PropsWithChildren<{
	items: DropdownItemProps[];
	testID?: string;
}>;

export const Dropdown: React.FC<DropdownProps> = ({
	children,
	items,
	testID,
}) => (
	<Menu testID={testID}>
		<Menu.Trigger asChild>{children}</Menu.Trigger>
		<Menu.Portal>
			<Menu.Overlay />
			<Menu.Content presentation="popover">
				<Menu.Close />
				{items.map(({ key, textValue, ...itemProps }) => (
					<Menu.Item key={key} accessibilityLabel={textValue} {...itemProps} />
				))}
			</Menu.Content>
		</Menu.Portal>
	</Menu>
);
