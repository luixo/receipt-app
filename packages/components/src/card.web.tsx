import type React from "react";

import { Card as CardRaw, card } from "@heroui/react";

import { Divider } from "~components/divider";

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

const slots = card();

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
				<div className={slots.header({ className: headerClassName })}>
					{header}
				</div>
				<Divider />
			</>
		) : null}
		<div className={slots.body({ className: bodyClassName })}>{children}</div>
		{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
		{footer ? (
			<>
				<Divider />
				<div className={slots.footer({ className: footerClassName })}>
					{footer}
				</div>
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
	<CardRaw
		data-testid={testID}
		className={className}
		isPressable={Boolean(onPress)}
		onPress={onPress}
	>
		<CardContent {...content} />
	</CardRaw>
);
