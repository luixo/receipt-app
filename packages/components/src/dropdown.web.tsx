import type React from "react";

import {
	DropdownItem,
	DropdownMenu,
	Dropdown as DropdownRaw,
	DropdownTrigger,
} from "@heroui/react";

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
		<DropdownTrigger>{children}</DropdownTrigger>
		<DropdownMenu items={items}>
			{({ key, className, children: content, textValue, onPress }) => (
				<DropdownItem
					key={key}
					className={className}
					// v2 item onPress misses Enter. Remove this exception with HeroUI v3.
					// oxlint-disable-next-line typescript/no-deprecated
					onAction={onPress}
					textValue={textValue ?? (typeof content === "string" ? content : key)}
				>
					{content}
				</DropdownItem>
			)}
		</DropdownMenu>
	</DropdownRaw>
);
