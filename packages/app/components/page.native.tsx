import type React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { useCSSVariable } from "uniwind";

import { useConnectionIntentions } from "~app/hooks/use-connection-intentions";
import { useDebtsIntentions } from "~app/hooks/use-debts-intentions";
import { useTRPC } from "~app/utils/trpc";
import type { IconName } from "~components/icons";
import { IconFamily, glyphMapping } from "~components/icons.native";
import type { FileRouteTypes } from "~web/entry/routeTree.gen";

type MenuElement = {
	iconName: IconName;
	text: string;
	pathname: FileRouteTypes["to"];
	badgeAmount?: number;
	hidden?: boolean;
};

type Props = {
	elements: MenuElement[];
};

export const useProtectedMenu = () => {
	const trpc = useTRPC();
	const { data } = useSuspenseQuery(trpc.user.get.queryOptions());
	return {
		debts: { badgeAmount: useDebtsIntentions() },
		peers: { badgeAmount: useConnectionIntentions() },
		admin: { hidden: data.user.role !== "admin" },
	};
};

export const Page: React.FC<Props> = ({ elements }) => {
	const foregroundColor = useCSSVariable(`--heroui-foreground`) as string;
	const backgroundColor = useCSSVariable(`--heroui-background`) as string;
	const primaryColor = useCSSVariable(`--heroui-primary`) as string;
	return (
		<NativeTabs
			labelStyle={{
				default: {
					color: foregroundColor,
				},
				selected: {
					color: primaryColor,
				},
			}}
			iconColor={{
				default: foregroundColor,
				selected: primaryColor,
			}}
		>
			{elements.map(({ text, pathname, iconName, badgeAmount, hidden }) => (
				<NativeTabs.Trigger
					key={pathname}
					name={pathname.slice(1)}
					hidden={hidden}
					contentStyle={{ backgroundColor }}
				>
					<NativeTabs.Trigger.Label>{text}</NativeTabs.Trigger.Label>
					<NativeTabs.Trigger.Icon
						src={
							<NativeTabs.Trigger.VectorIcon
								family={IconFamily}
								name={glyphMapping[iconName]}
							/>
						}
					/>
					{badgeAmount ? (
						<NativeTabs.Trigger.Badge>
							{badgeAmount.toString()}
						</NativeTabs.Trigger.Badge>
					) : null}
				</NativeTabs.Trigger>
			))}
		</NativeTabs>
	);
};
