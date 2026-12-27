import type React from "react";

import { Card as CardRaw, buttonVariants } from "@heroui/react";
import type { CreateLinkProps, LinkProps } from "@tanstack/react-router";
import { createLink } from "@tanstack/react-router";

import type { ButtonProps } from "~components/button.base";
import { ButtonContent } from "~components/button.web";
import { CardContent } from "~components/card.web";
import type { Props as CardProps } from "~components/card.web";
import { InteractiveParentContext } from "~components/interactive-parent-context.web";
import { Text } from "~components/text";
import { cn } from "~components/utils";

import type { RightJoinProps } from "./link.base";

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
		<InteractiveParentContext value>
			{typeof children === "string" || typeof children === "number" ? (
				<Text>{children}</Text>
			) : (
				children
			)}
		</InteractiveParentContext>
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
		testID,
		variant,
		size,
		isIconOnly,
		fullWidth,
		className,
		startContent,
		endContent,
		children,
		onPress,
		onClick,
		href,
		...props
	}: RightJoinProps<CreateLinkProps, Omit<ButtonProps, "form" | "type">> &
		Pick<React.ComponentProps<"a">, "href" | "onClick">) => {
		const unavailable = disabled || isDisabled || isPending;
		return (
			<a
				{...props}
				href={unavailable ? undefined : href}
				onClick={unavailable ? undefined : (onPress ?? onClick)}
				role={unavailable ? "link" : undefined}
				aria-disabled={unavailable || undefined}
				tabIndex={unavailable ? -1 : undefined}
				aria-label={
					props["aria-label"] ?? (isIconOnly ? props.title : undefined)
				}
				data-testid={testID}
				className={cn(
					buttonVariants({ variant, size, isIconOnly, fullWidth }),
					isIconOnly && "shrink-0",
					className,
				)}
			>
				<ButtonContent
					startContent={startContent}
					endContent={endContent}
					isPending={isPending}
					isIconOnly={isIconOnly}
				>
					{children}
				</ButtonContent>
			</a>
		);
	},
);

export const CardLink = createLink(
	({
		disabled,
		className,
		href,
		onClick,
		testID,
		header,
		headerClassName,
		footer,
		footerClassName,
		bodyClassName,
		children,
		...props
	}: RightJoinProps<CreateLinkProps, Omit<CardProps, "onPress">> &
		Pick<React.ComponentProps<"a">, "href" | "onClick">) => (
		<CardRaw<"a">
			{...props}
			render={({ children: content, ...anchorProps }) => (
				<a {...anchorProps}>{content}</a>
			)}
			href={disabled ? undefined : href}
			onClick={disabled ? undefined : onClick}
			aria-disabled={disabled || undefined}
			data-testid={testID}
			className={cn(linkFocus, className)}
		>
			<InteractiveParentContext value>
				<CardContent
					header={header}
					headerClassName={headerClassName}
					footer={footer}
					footerClassName={footerClassName}
					bodyClassName={bodyClassName}
				>
					{children}
				</CardContent>
			</InteractiveParentContext>
		</CardRaw>
	),
);
