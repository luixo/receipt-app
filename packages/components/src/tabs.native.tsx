import React from "react";
import { Pressable } from "react-native";

import { identity } from "remeda";

import { ScrollView } from "~components/scroll-view";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";

import type { Props } from "./tabs.base";

export const Tabs = <T extends string>({
	tabs,
	children,
	getTitle = identity(),
}: Props<T>) => {
	// oxlint-disable-next-line typescript/no-non-null-assertion
	const [selectedTab, setSelectedTab] = React.useState<T>(tabs[0]!);
	return (
		<View role="tabpanel">
			<ScrollView horizontal showsHorizontalScrollIndicator={false}>
				<View
					role="tablist"
					className="flex-row gap-1 rounded-xl bg-default p-1"
				>
					{tabs.map((tab) => (
						<Pressable
							key={tab}
							role="tab"
							aria-selected={selectedTab === tab}
							onPress={() => setSelectedTab(tab)}
							className={cn(
								"rounded-lg px-4 py-2",
								selectedTab === tab && "bg-accent",
							)}
						>
							<Text
								className={cn(
									"truncate text-sm font-medium",
									selectedTab === tab && "text-accent-foreground",
								)}
							>
								{getTitle(tab)}
							</Text>
						</Pressable>
					))}
				</View>
				{children(selectedTab)}
			</ScrollView>
		</View>
	);
};
