import { Tabs as NativeTabs, Tab } from "@heroui/react";
import { identity } from "remeda";

import type { Props } from "./tabs.base";

// Generic component has to be a function
// oxlint-disable-next-line react/function-component-definition func-style
export function Tabs<T extends string>({
	tabs,
	children,
	getTitle = identity(),
}: Props<T>) {
	return (
		<NativeTabs aria-label="Options" classNames={{ tab: "whitespace-nowrap" }}>
			{tabs.map((tab) => (
				<Tab key={tab} title={getTitle(tab)}>
					{children(tab)}
				</Tab>
			))}
		</NativeTabs>
	);
}
