import type React from "react";

import { Menu } from "heroui-native/menu";

import type { Props } from "./dropdown.base";

export const Dropdown: React.FC<Props> = ({ children, items, testID }) => (
	<Menu testID={testID}>
		<Menu.Trigger asChild>{children}</Menu.Trigger>
		<Menu.Portal>
			<Menu.Overlay />
			<Menu.Content presentation="popover">
				<Menu.Close />
				{items.map((item) => {
					if (!("options" in item)) {
						const { key, textValue, ...itemProps } = item;
						return (
							<Menu.Item
								key={key}
								accessibilityLabel={textValue}
								{...itemProps}
							/>
						);
					}
					return (
						<Menu.Group
							key={item.key}
							accessibilityLabel={item.label}
							selectionMode="single"
							selectedKeys={[item.selectedKey]}
							disallowEmptySelection
						>
							{item.options.map(({ key, label, onPress }) => (
								<Menu.Item key={key} id={key} onPress={onPress}>
									<Menu.ItemIndicator />
									<Menu.ItemTitle>{label}</Menu.ItemTitle>
								</Menu.Item>
							))}
						</Menu.Group>
					);
				})}
			</Menu.Content>
		</Menu.Portal>
	</Menu>
);
