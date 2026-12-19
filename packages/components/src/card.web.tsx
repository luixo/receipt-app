import type React from "react";

import { Card as CardRaw } from "@heroui/react";

import { Divider } from "~components/divider";
import { InteractiveParentContext } from "~components/interactive-parent-context.web";
import { cn } from "~components/utils";

const renderButton = ({
	className,
	children,
	...props
}: React.ComponentProps<"button">) => (
	<button
		{...props}
		type="button"
		className={cn("cursor-pointer text-start", className)}
	>
		<InteractiveParentContext value>{children}</InteractiveParentContext>
	</button>
);

export type Props = React.PropsWithChildren<{
	className?: string;
	testID?: string;
	bodyClassName?: string;
	header?: React.ReactNode;
	headerClassName?: string;
	footer?: React.ReactNode;
	footerClassName?: string;
	onPress?: () => void;
}>;

export const CardContent: React.FC<Props> = ({
	bodyClassName,
	header,
	headerClassName,
	footer,
	footerClassName,
	children,
}) => (
	<>
		{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
		{header ? (
			<>
				<CardRaw.Header className={headerClassName}>{header}</CardRaw.Header>
				<Divider />
			</>
		) : null}
		<CardRaw.Content className={bodyClassName}>{children}</CardRaw.Content>
		{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
		{footer ? (
			<>
				<Divider />
				<CardRaw.Footer className={footerClassName}>{footer}</CardRaw.Footer>
			</>
		) : null}
	</>
);

export const Card: React.FC<Props> = ({
	className,
	testID,
	onPress,
	...content
}) => (
	<CardRaw<"button">
		data-testid={testID}
		className={className}
		render={onPress ? renderButton : undefined}
		onClick={onPress}
	>
		<CardContent {...content} />
	</CardRaw>
);
