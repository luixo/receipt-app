import type React from "react";

import type { RightJoinProps } from "@heroui/react";
import type { CreateLinkProps, LinkProps } from "@tanstack/react-router";
import { createLink } from "@tanstack/react-router";

import { Button } from "~components/button";
import { Card } from "~components/card";
import { cn } from "~components/utils";

const linkFocus =
	"focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const RawLink = ({
	testID,
	color = "primary",
	className,
	disabled,
	href,
	onClick,
	children,
	...props
}: RightJoinProps<CreateLinkProps, React.ComponentProps<"a">> &
	Pick<Props, "testID">) => (
	<a
		{...props}
		href={disabled ? undefined : href}
		onClick={disabled ? undefined : onClick}
		aria-disabled={disabled || undefined}
		data-testid={testID}
		className={cn(
			"relative inline-flex items-center text-medium no-underline outline-transparent transition-opacity outline-solid tap-highlight-transparent hover:opacity-hover active:opacity-disabled",
			linkFocus,
			color === "primary" ? "text-primary" : "text-foreground",
			disabled && "pointer-events-none cursor-default opacity-disabled",
			className,
		)}
	>
		{children}
	</a>
);
export type Props = Omit<LinkProps, "children" | "color"> & {
	children?: React.ReactNode;
	className?: string;
	color?: "foreground" | "primary";
	testID?: string;
};
export const Link: React.FC<Props> = createLink(RawLink);

export const ButtonLink = createLink(
	({
		disabled,
		isDisabled,
		isLoading,
		...props
	}: RightJoinProps<CreateLinkProps, React.ComponentProps<typeof Button>> &
		Pick<React.ComponentProps<"a">, "href" | "onClick">) => {
		const unavailable = disabled || isDisabled || isLoading;
		return (
			<Button
				{...props}
				as="a"
				isDisabled={disabled || isDisabled}
				isLoading={isLoading}
				{...(unavailable ? { href: undefined, onClick: undefined } : {})}
			/>
		);
	},
);

const CardAnchor = ({
	children,
	href,
	onLinkClick,
	...props
}: React.ComponentProps<"a"> & {
	onLinkClick?: React.MouseEventHandler<HTMLAnchorElement>;
}) => (
	<a {...props} href={href} onClick={onLinkClick}>
		{children}
	</a>
);

export const CardLink = createLink(
	({
		disabled,
		className,
		href,
		onClick,
		...props
	}: RightJoinProps<CreateLinkProps, React.ComponentProps<typeof Card>> &
		Pick<React.ComponentProps<"a">, "href" | "onClick">) => (
		<Card
			{...props}
			{...(disabled
				? { tabIndex: -1 }
				: { href, onLinkClick: onClick, tabIndex: 0 })}
			as={CardAnchor}
			className={cn(linkFocus, className)}
		/>
	),
);
