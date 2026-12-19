import React from "react";

import { useTranslation } from "react-i18next";

import { Button, ButtonGroup } from "~components/button";
import { Spinner } from "~components/spinner";
import { cn } from "~components/utils";

export type Direction = "positive" | "negative";

const SignButton: React.FC<
	React.ComponentProps<typeof Button> & {
		direction: Direction;
		isSelected?: boolean;
	}
> = ({
	isPending,
	isSelected = false,
	direction,
	className,
	variant,
	testID,
	children,
	...props
}) => {
	const { t } = useTranslation("default");
	return (
		<Button
			testID={testID ?? `sign-button-${direction}`}
			variant={variant ?? (isSelected ? undefined : "outline")}
			aria-pressed={isSelected}
			className={cn(
				"flex-1",
				direction === "positive"
					? "[--sign-color:var(--color-credit)] [--sign-text:var(--color-credit-foreground)]"
					: "[--sign-color:var(--color-debit)] [--sign-text:var(--color-debit-foreground)]",
				isSelected
					? "bg-(--sign-color) text-(--sign-text)"
					: "border-(--sign-color)",
				className,
			)}
			{...props}
		>
			{isPending ? (
				<Spinner size="sm" />
			) : (
				(children ?? t(`components.signButtonGroup.${direction}`))
			)}
		</Button>
	);
};

export const SkeletonSignButtonGroup = () => (
	<ButtonGroup className="flex-row" testID="sign-button-group">
		<SignButton direction="positive" isDisabled isSelected />
		<SignButton direction="negative" isDisabled />
	</ButtonGroup>
);

type Props = {
	isPending: boolean;
	disabled?: boolean;
	direction: Direction;
	onUpdate: (direction: Direction) => void;
};

export const SignButtonGroup: React.FC<Props> = ({
	isPending,
	disabled,
	direction,
	onUpdate,
}) => {
	const setPositive = React.useCallback(() => onUpdate("positive"), [onUpdate]);
	const setNegative = React.useCallback(() => onUpdate("negative"), [onUpdate]);
	return (
		<ButtonGroup
			className="flex-row"
			testID="sign-button-group"
			isDisabled={disabled || isPending}
		>
			<SignButton
				direction="positive"
				isSelected={direction === "positive"}
				onPress={setPositive}
				isPending={isPending}
			/>
			<SignButton
				direction="negative"
				isSelected={direction === "negative"}
				onPress={setNegative}
				isPending={isPending}
			/>
		</ButtonGroup>
	);
};
