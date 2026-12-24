import type React from "react";

import { Dialog } from "heroui-native/dialog";

import { Icon } from "~components/icons";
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
			<View
				role="alert"
				testID={testID}
				className="w-full rounded-3xl bg-content1 p-6 shadow-medium"
			>
				<View className="mb-3 size-10 items-center justify-center rounded-full bg-danger/10">
					<Icon name="warning" className="size-5 text-danger" />
				</View>
				<Text variant="h3" className="text-base font-medium">
					{heading}
				</Text>
				<View className="mt-2 text-default-600">
					<>{children}</>
				</View>
				{footer ? (
					<View className="mt-5 flex-row flex-wrap justify-end gap-2">
						{footer}
					</View>
				) : null}
			</View>
		);
	}
	return (
		<Dialog isOpen={isOpen} onOpenChange={onClose}>
			<Dialog.Portal>
				<Dialog.Overlay />
				<Dialog.Content
					className="gap-3"
					aria-label={label ?? heading}
					testID={testID}
				>
					<Dialog.Title>{heading}</Dialog.Title>
					{children}
					{footer ? (
						<View className="flex-row justify-end gap-2">{footer}</View>
					) : null}
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog>
	);
};
