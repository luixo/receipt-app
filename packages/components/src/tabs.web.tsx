import { Tabs as TabsRaw } from "@heroui/react";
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
		<TabsRaw>
			<TabsRaw.ListContainer>
				<TabsRaw.List aria-label="Options">
					{tabs.map((tab) => (
						<TabsRaw.Tab key={tab} id={tab} className="whitespace-nowrap">
							{getTitle(tab)}
							<TabsRaw.Indicator />
						</TabsRaw.Tab>
					))}
				</TabsRaw.List>
			</TabsRaw.ListContainer>
			{tabs.map((tab) => (
				<TabsRaw.Panel key={tab} id={tab}>
					{children(tab)}
				</TabsRaw.Panel>
			))}
		</TabsRaw>
	);
}
