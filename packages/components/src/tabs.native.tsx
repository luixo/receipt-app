import React from "react";
import { Pressable, View as RawView } from "react-native";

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
		<View className="gap-sm">
			<ScrollView horizontal showsHorizontalScrollIndicator={false}>
				<View
					role="tablist"
					className="flex-row gap-2xs rounded-xl bg-default p-inset-2xs"
				>
					{tabs.map((tab) => (
						<Pressable
							key={tab}
							role="tab"
							aria-selected={selectedTab === tab}
							onPress={() => setSelectedTab(tab)}
							className={cn(
								"rounded-lg px-inset-md py-inset-xs",
								selectedTab === tab && "bg-accent",
							)}
						>
							<Text
								variant="body-sm"
								className={cn(
									"truncate font-medium",
									selectedTab === tab && "text-accent-foreground",
								)}
							>
								{getTitle(tab)}
							</Text>
						</Pressable>
					))}
				</View>
			</ScrollView>
			<RawView role="tabpanel">{children(selectedTab)}</RawView>
		</View>
	);
};
