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
				className="w-full rounded-3xl bg-surface p-inset-lg shadow-md"
			>
				<View className="mb-sm size-10 items-center justify-center rounded-full bg-danger/10">
					<Icon name="warning" className="size-icon-md text-danger" />
				</View>
				<Text variant="h3" className="text-base font-medium">
					{heading}
				</Text>
				<View className="mt-xs text-muted">
					<>{children}</>
				</View>
				{footer ? (
					<View className="mt-lg flex-row flex-wrap justify-end gap-xs">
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
					className="gap-sm"
					aria-label={label ?? heading}
					testID={testID}
				>
					<Dialog.Title>{heading}</Dialog.Title>
					{children}
					{footer ? (
						<View className="flex-row justify-end gap-xs">{footer}</View>
					) : null}
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog>
	);
};
