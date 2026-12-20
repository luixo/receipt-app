import type React from "react";

import { Modal, ModalBody, ModalContent, ModalFooter } from "@heroui/react";

import { Text } from "~components/text";

import type { Props } from "./alert-dialog.base";

export const AlertDialog: React.FC<Props> = ({
	isOpen,
	onClose,
	label,
	heading,
	children,
	footer,
	testID,
}) => (
	<Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside">
		<ModalContent role="alertdialog" aria-label={label} data-testid={testID}>
			<Text variant="h3" className="px-6 pe-10 pt-4">
				{heading}
			</Text>
			{children === undefined || children === null ? null : (
				<ModalBody>{children}</ModalBody>
			)}
			<ModalFooter>{footer}</ModalFooter>
		</ModalContent>
	</Modal>
);
