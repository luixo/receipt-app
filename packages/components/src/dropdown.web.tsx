import type React from "react";

import { Dropdown as DropdownRaw } from "@heroui/react";

import type { Props } from "./dropdown.base";

export const Dropdown: React.FC<Props> = ({ children, items, testID }) => (
	<DropdownRaw>
		{children}
		<DropdownRaw.Popover>
			<DropdownRaw.Menu data-testid={testID}>
				{items.map((item) => {
					if (!("options" in item)) {
						const {
							key,
							className,
							children: content,
							textValue,
							onPress,
						} = item;
						return (
							<DropdownRaw.Item
								key={key}
								id={key}
								className={className}
								onAction={onPress}
								textValue={
									textValue ?? (typeof content === "string" ? content : key)
								}
							>
								{content}
							</DropdownRaw.Item>
						);
					}
					return (
						<DropdownRaw.Section
							key={item.key}
							aria-label={item.label}
							selectionMode="single"
							selectedKeys={[item.selectedKey]}
							disallowEmptySelection
						>
							{item.options.map(({ key, label, onPress }) => (
								<DropdownRaw.Item
									key={key}
									id={key}
									textValue={label}
									onAction={onPress}
								>
									<DropdownRaw.ItemIndicator />
									{label}
								</DropdownRaw.Item>
							))}
						</DropdownRaw.Section>
					);
				})}
			</DropdownRaw.Menu>
		</DropdownRaw.Popover>
	</DropdownRaw>
);
