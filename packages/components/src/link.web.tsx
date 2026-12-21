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
			"text-blue-500 decoration-blue-500 outline-transparent outline-solid hover:opacity-80",
			linkFocus,
			disabled && "pointer-events-none cursor-default opacity-50",
			className,
		)}
	>
		{children}
	</a>
);
export type Props = Omit<LinkProps, "children"> & {
	children?: React.ReactNode;
	className?: string;
	testID?: string;
};
export const Link: React.FC<Props> = createLink(RawLink);

export const ButtonLink = createLink(
	({
		disabled,
		isDisabled,
		isPending,
		...props
	}: RightJoinProps<CreateLinkProps, React.ComponentProps<typeof Button>> &
		Pick<React.ComponentProps<"a">, "href" | "onClick">) => {
		const unavailable = disabled || isDisabled || isPending;
		const anchorProps = {
			role: "link",
			...(unavailable
				? { href: undefined, onClick: undefined, tabIndex: -1 }
				: {}),
		};
		return (
			<Button
				{...props}
				{...anchorProps}
				as="a"
				isDisabled={disabled || isDisabled}
				isPending={isPending}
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
