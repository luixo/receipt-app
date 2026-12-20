import type React from "react";

import { useTranslation } from "react-i18next";

import { useBooleanState } from "~app/hooks/use-boolean-state";
import { AlertDialog } from "~components/alert-dialog";
import { Button } from "~components/button";
import { Text } from "~components/text";

type Props = {
	onConfirm: () => void;
	onCancel?: () => void;
	isPending?: boolean;
	title: string;
	subtitle?: React.ReactNode;
	confirmText: string;
	yesText?: string;
	noText?: string;
	children: (controls: { openModal: () => void }) => React.ReactNode;
};

export const ConfirmDialog: React.FC<Props> = ({
	onConfirm,
	onCancel,
	title,
	confirmText,
	subtitle,
	yesText,
	noText,
	isPending,
	children,
}) => {
	const { t } = useTranslation("default");
	const [isOpen, { setTrue: openModal, setFalse: close }] = useBooleanState();
	const cancel = () => {
		close();
		onCancel?.();
	};
	return (
		<>
			{children({ openModal })}
			<AlertDialog
				label={title}
				heading={confirmText}
				isOpen={isOpen}
				onClose={cancel}
				footer={
					<>
						<Button variant="tertiary" onPress={cancel} isDisabled={isPending}>
							{noText ?? t("components.confirmModal.no")}
						</Button>
						<Button
							variant="danger"
							onPress={() => {
								close();
								onConfirm();
							}}
							isDisabled={isPending}
							isPending={isPending}
						>
							{yesText ?? t("components.confirmModal.yes")}
						</Button>
					</>
				}
			>
				{typeof subtitle === "string" ? <Text>{subtitle}</Text> : subtitle}
			</AlertDialog>
		</>
	);
};
