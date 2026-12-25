import type React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";

import {
	AmountBadge,
	ConnectionIntentionsBadge,
	DebtIntentionsBadge,
} from "~app/components/amount-badge";
import { AdminWrapper } from "~app/components/app/admin-wrapper";
import { PageWrapper } from "~app/components/page-wrapper";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { usePathname, useSearchParams } from "~app/hooks/navigation";
import { useTRPC } from "~app/utils/trpc";
import { Icon } from "~components/icons";
import type { IconName } from "~components/icons";
import { Link } from "~components/link";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";
import type { FileRouteTypes } from "~web/entry/routeTree.gen";

type MenuElement = {
	iconName: IconName;
	text: string;
	pathname: FileRouteTypes["to"];
	Badge?: typeof AmountBadge;
};

const AdminOnly = suspendedFallback<React.PropsWithChildren>(({ children }) => {
	const trpc = useTRPC();
	const { data } = useSuspenseQuery(trpc.user.get.queryOptions());
	return data.user.role === "admin" ? children : null;
}, null);

const AdminItem: React.FC<React.PropsWithChildren> = ({ children }) => (
	<AdminWrapper>
		<AdminOnly>{children}</AdminOnly>
	</AdminWrapper>
);

const protectedMenu = {
	debts: { Badge: DebtIntentionsBadge },
	peers: { Badge: ConnectionIntentionsBadge },
	admin: { PageWrapper: AdminWrapper, ItemWrapper: AdminItem },
};

export const useProtectedMenu = () => protectedMenu;

const MenuItemComponent: React.FC<MenuElement & { selected: boolean }> = ({
	iconName,
	pathname,
	text,
	Badge = AmountBadge,
	selected,
}) => (
	<Link
		key={pathname}
		to={pathname}
		className={cn(
			"flex flex-1 flex-col items-center justify-center",
			selected ? "text-blue-500" : "text-foreground",
		)}
	>
		<Badge>
			<Icon name={iconName} className="size-icon" />
		</Badge>
		<Text className="text-sm/8">{text}</Text>
	</Link>
);

type Props = {
	children?: ViewReactNode;
	elements: (MenuElement & {
		ItemWrapper?: React.FC<React.PropsWithChildren>;
		PageWrapper?: React.FC<React.PropsWithChildren>;
	})[];
};

export const Page: React.FC<Props> = ({ children, elements }) => {
	const pathname = usePathname();
	const Wrapper = elements.find(
		(element) => element.pathname === pathname,
	)?.PageWrapper;
	const { bot } = useSearchParams("__root__");
	return (
		<View className="h-full flex-col">
			<PageWrapper wrapper={Wrapper}>{children}</PageWrapper>
			{bot ? null : (
				<View
					className="z-20 shrink-0 flex-row bg-surface p-inset-xs shadow-lg"
					testID="sticky-menu"
				>
					<View
						className="absolute inset-x-0 top-0 h-(--border-width) bg-border"
						testID="navigation-divider"
					/>
					<View className="mx-auto max-w-screen-sm flex-1 flex-row">
						{elements.map(({ ItemWrapper, ...props }) => {
							const element = (
								<MenuItemComponent
									key={props.pathname}
									{...props}
									selected={pathname.startsWith(props.pathname)}
								/>
							);
							if (ItemWrapper) {
								return (
									<ItemWrapper key={props.pathname}>{element}</ItemWrapper>
								);
							}
							return element;
						})}
					</View>
				</View>
			)}
		</View>
	);
};
