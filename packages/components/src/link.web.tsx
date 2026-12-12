import type React from "react";

import type { CreateLinkProps, LinkProps } from "@tanstack/react-router";
import { createLink } from "@tanstack/react-router";

import { Button } from "~components/button";
import { Card } from "~components/card";
import { cn } from "~components/utils";

type RightJoinProps<L, R> = Omit<L, keyof R> & R;

const linkFocus =
	"focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const RawLink = ({
	testID,
	color: _color,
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
export type Props = Omit<LinkProps, "children" | "color"> & {
	children?: React.ReactNode;
	className?: string;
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
				isDisabled={unavailable}
				isLoading={isLoading}
				{...(unavailable ? { href: undefined, onClick: undefined } : {})}
			/>
		);
	},
);
export const CardLink = createLink(
	({
		disabled,
		className,
		...props
	}: RightJoinProps<CreateLinkProps, React.ComponentProps<typeof Card>> &
		Pick<React.ComponentProps<"a">, "href" | "onClick">) => (
		<Card
			{...props}
			as="a"
			className={cn(linkFocus, className)}
			{...(disabled
				? { href: undefined, onClick: undefined, tabIndex: -1 }
				: { tabIndex: 0 })}
		/>
	),
);
