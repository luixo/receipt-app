import type React from "react";

import { useTranslation } from "react-i18next";

import { Button } from "~components/button";
import { ConfirmDialog } from "~components/confirm-dialog";
import { Dropdown } from "~components/dropdown";
import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { View } from "~components/view";

export const SkeletonRemoveButton: React.FC<
	Omit<
		React.ComponentProps<typeof Button>,
		"variant" | "isIconOnly" | "startContent"
	>
> = ({ children, ...props }) => (
	<Button
		{...props}
		variant="danger"
		startContent={<Icon className="size-icon" name="trash" />}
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

const RemoveComponent: React.FC<ComponentProps> = ({
	mutation,
	onRemove,
	children,
	subtitle,
}) => {
	const { t } = useTranslation("default");
	return (
		<ConfirmDialog
			onConfirm={onRemove}
			isPending={mutation.isPending}
			title={t("components.removeButton.title")}
			subtitle={subtitle}
			confirmText={t("components.removeButton.confirmText")}
		>
			{children}
		</ConfirmDialog>
	);
};

export const RemoveDropdown: React.FC<
	Omit<ComponentProps, "children"> & {
		label: string;
		noConfirm: boolean;
		isDisabled?: boolean;
		testID?: string;
	}
> = ({ label, noConfirm, isDisabled, testID, ...props }) => (
	<RemoveComponent {...props}>
		{({ openModal }) => (
			<Dropdown
				items={[
					{
						key: "remove",
						textValue: label,
						onPress: noConfirm ? props.onRemove : openModal,
						children: (
							<View className="flex-row items-center gap-2xs text-danger">
								<Icon name="trash" className="m-2xs size-icon-sm" />
								<Text>{label}</Text>
							</View>
						),
					},
				]}
			>
				<Button
					variant="outline"
					isIconOnly
					aria-label={label}
					isDisabled={isDisabled || props.mutation.isPending}
					testID={testID}
				>
					<Icon name="ellipsis" className="size-icon-sm" />
				</Button>
			</Dropdown>
		)}
	</RemoveComponent>
);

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
					mutation.isPending ? null : (
						<Icon className="size-icon" name="trash" />
					)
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
		startContent={<Icon name="trash" className="size-icon" />}
	>
		{children}
	</Button>
);
