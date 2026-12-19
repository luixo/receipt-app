import type React from "react";

import {
	CardBody,
	CardFooter,
	CardHeader,
	Card as CardRaw,
} from "@heroui/react";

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

export const Card: React.FC<
	Props & { as?: React.ComponentProps<typeof CardRaw>["as"] }
> = ({
	className,
	testID,
	bodyClassName,
	header,
	headerClassName,
	footer,
	footerClassName,
	children,
	as,
	...props
}) => (
	<CardRaw
		data-testid={testID}
		className={className}
		as={as}
		isPressable={Boolean(props.onPress)}
		{...props}
	>
		{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
		{header ? (
			<>
				<CardHeader className={headerClassName}>{header}</CardHeader>
				<Divider />
			</>
		) : null}
		<CardBody className={bodyClassName}>{children}</CardBody>
		{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
		{footer ? (
			<>
				<Divider />
				<CardFooter className={footerClassName}>{footer}</CardFooter>
			</>
		) : null}
	</CardRaw>
);
