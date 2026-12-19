import type React from "react";

import { Dialog } from "heroui-native/dialog";

import { Card } from "~components/card";
import { Text } from "~components/text";
import { View } from "~components/view";

import type { Props } from "./alert-dialog.base";

export const AlertDialog: React.FC<Props> = ({
	isOpen,
	onClose,
	label,
	heading,
	children,
	footer,
	testID,
}) => {
	if (isOpen === undefined) {
		return (
			<Card
				testID={testID}
				header={
					<View role="alert">
						<Text variant="h3" className="text-danger">
							{heading}
						</Text>
					</View>
				}
				footer={footer}
				footerClassName="flex-row justify-end"
			>
				{children}
			</Card>
		);
	}
	return (
		<Dialog isOpen={isOpen} onOpenChange={onClose}>
			<Dialog.Portal>
				<Dialog.Overlay />
				<Dialog.Content className="gap-3" aria-label={label} testID={testID}>
					<Dialog.Title>{heading}</Dialog.Title>
					{children}
					<View className="flex-row justify-end gap-2">{footer}</View>
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog>
	);
};
