import type React from "react";

import { button, card } from "@heroui/react";
import type { CreateLinkProps, LinkProps } from "@tanstack/react-router";
import { createLink } from "@tanstack/react-router";

import type { ButtonProps } from "~components/button.base";
import { ButtonContent, useButtonAppearance } from "~components/button.web";
import { CardContent } from "~components/card.web";
import type { Props as CardProps } from "~components/card.web";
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
		const { group, ...styles } = useButtonAppearance(variant, className);
		const unavailable =
			disabled || (isDisabled ?? group?.isDisabled) || isPending;
		const buttonSize = size ?? group?.size;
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
				className={button({
					...styles,
					size: buttonSize,
					isIconOnly,
					isDisabled: unavailable,
					fullWidth: fullWidth ?? group?.fullWidth,
					isInGroup: Boolean(group),
					className: cn(
						linkFocus,
						"active:scale-[0.97]",
						styles.variant === "light"
							? "hover:bg-default/40"
							: "hover:opacity-hover",
						styles.className,
					),
				})}
			>
				{startContent}
				<ButtonContent
					isPending={isPending}
					isIconOnly={isIconOnly}
					size={buttonSize}
				>
					{children}
				</ButtonContent>
				{endContent}
			</a>
		);
	},
);

const cardStyles = card();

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
		<a
			{...props}
			href={disabled ? undefined : href}
			onClick={disabled ? undefined : onClick}
			aria-disabled={disabled || undefined}
			data-testid={testID}
			className={cardStyles.base({ className: cn(linkFocus, className) })}
		>
			<CardContent
				header={header}
				headerClassName={headerClassName}
				footer={footer}
				footerClassName={footerClassName}
				bodyClassName={bodyClassName}
			>
				{children}
			</CardContent>
		</a>
	),
);
