import React from "react";

import { AmountBadge } from "~app/components/amount-badge";
import { PageWrapper } from "~app/components/page-wrapper";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { NavigationContext } from "~app/contexts/navigation-context";
import { Icon } from "~components/icons";
import type { IconName } from "~components/icons";
import { Link } from "~components/link";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";
import type { FileRouteTypes } from "~web/entry/routeTree.gen";

type ShowProps = {
	useShow?: () => boolean;
};

type MenuElement = {
	iconName: IconName;
	text: string;
	pathname: FileRouteTypes["to"];
	useBadgeAmount?: () => number;
} & ShowProps;

const useZero = () => 0;
const useTrue = () => true;

const WithShow = suspendedFallback<React.PropsWithChildren<ShowProps>>(
	({ useShow = useTrue, children }) => {
		const show = useShow();
		if (!show) {
			return null;
		}
		return <>{children}</>;
	},
	() => null,
);

const MenuItemComponent: React.FC<MenuElement & { selected: boolean }> = ({
	iconName,
	pathname,
	text,
	useBadgeAmount = useZero,
	useShow,
	selected,
}) => (
	<WithShow useShow={useShow}>
		<Link
			key={pathname}
			to={pathname}
			className="flex flex-1 flex-col items-center justify-center"
			color={selected ? "primary" : "foreground"}
		>
			<AmountBadge useAmount={useBadgeAmount}>
				<Icon name={iconName} className="size-6" />
			</AmountBadge>
			<Text className={cn("text-sm/8", selected ? "text-primary" : undefined)}>
				{text}
			</Text>
		</Link>
	</WithShow>
);

type Props = {
	children?: ViewReactNode;
	elements: (MenuElement & {
		ItemWrapper?: React.FC<React.PropsWithChildren>;
		PageWrapper?: React.FC<React.PropsWithChildren>;
	})[];
};

export const Page: React.FC<Props> = ({ children, elements }) => {
	const { usePathname, useSearchParams } = React.use(NavigationContext);
	const pathname = usePathname();
	const Wrapper = elements.find(
		(element) => element.pathname === pathname,
	)?.PageWrapper;
	const { bot } = useSearchParams("__root__");
	return (
		<>
			<PageWrapper wrapper={Wrapper}>{children}</PageWrapper>
			{bot ? null : (
				<View
					className="fixed bottom-0 left-0 z-20 w-full flex-row bg-content1 p-2 shadow-lg"
					testID="sticky-menu"
				>
					<View
						className="absolute inset-x-0 top-0 h-px bg-default-200"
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
		</>
	);
};
