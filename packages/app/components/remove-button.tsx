import type React from "react";

import { useTranslation } from "react-i18next";

import { ConfirmModal } from "~app/components/confirm-modal";
import { Button } from "~components/button";
import { Icon } from "~components/icons";

export const SkeletonRemoveButton: React.FC<
	Omit<
		React.ComponentProps<typeof Button>,
		"variant" | "isIconOnly" | "startContent"
	>
> = ({ children, ...props }) => (
	<Button
		{...props}
		variant="danger"
		startContent={<Icon className="size-6" name="trash" />}
		// oxlint-disable-next-line typescript/strict-boolean-expressions
		isIconOnly={!children}
	>
		{children}
	</Button>
);

type ComponentProps = {
	mutation: { isPending: boolean };
	onRemove: () => void;
	subtitle?: string;
	children: (controls: { openModal: () => void }) => React.ReactNode;
};

export const RemoveComponent: React.FC<ComponentProps> = ({
	mutation,
	onRemove,
	children,
	subtitle,
}) => {
	const { t } = useTranslation("default");
	return (
		<ConfirmModal
			onConfirm={onRemove}
			isPending={mutation.isPending}
			title={t("components.removeButton.title")}
			subtitle={subtitle}
			confirmText={t("components.removeButton.confirmText")}
		>
			{children}
		</ConfirmModal>
	);
};

type Props = {
	mutation: { isPending: boolean };
	onRemove: () => void;
	children?: string;
	subtitle?: string;
	noConfirm?: boolean;
} & Omit<React.ComponentProps<typeof Button>, "onClick" | "color" | "children">;

export const RemoveButton: React.FC<Props> = ({
	mutation,
	onRemove,
	children,
	subtitle,
	noConfirm,
	...props
}) => (
	<RemoveComponent onRemove={onRemove} mutation={mutation} subtitle={subtitle}>
		{({ openModal }) => (
			<Button
				onPress={noConfirm ? onRemove : openModal}
				variant="danger"
				testID="remove-button"
				isIconOnly={!children}
				{...props}
				isDisabled={props.isDisabled || mutation.isPending}
				isPending={props.isPending || mutation.isPending}
				startContent={
					mutation.isPending ? null : <Icon className="size-6" name="trash" />
				}
			>
				{children}
			</Button>
		)}
	</RemoveComponent>
);

export const RemoveButtonSkeleton: React.FC<
	React.ComponentProps<typeof Button>
> = ({ children, ...props }) => (
	<Button
		variant="danger"
		{...props}
		isDisabled
		startContent={<Icon name="trash" className="size-6" />}
	>
		{children}
	</Button>
);
