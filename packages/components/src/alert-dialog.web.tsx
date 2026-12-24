import React from "react";

import { Modal, ModalBody, ModalContent, ModalFooter } from "@heroui/react";

import { Icon } from "~components/icons";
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
}) => {
	const descriptionId = React.useId();
	if (isOpen === undefined) {
		return (
			<section
				role="alertdialog"
				aria-label={label ?? heading}
				aria-describedby={descriptionId}
				data-testid={testID}
				className="flex w-full min-w-0 flex-col gap-3 rounded-3xl bg-content1 p-6 shadow-medium"
			>
				<div className="flex items-center gap-2">
					<div className="flex size-10 items-center justify-center rounded-full bg-danger/10 text-danger">
						<Icon name="warning" className="size-5" />
					</div>
					<h3 className="text-xl font-medium">{heading}</h3>
				</div>
				<div
					id={descriptionId}
					className="mt-2 flex flex-col wrap-anywhere text-default-600"
				>
					{children}
				</div>
				{footer ? (
					<div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>
				) : null}
			</section>
		);
	}
	return (
		<Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside">
			<ModalContent
				role="alertdialog"
				aria-label={label ?? heading}
				data-testid={testID}
			>
				<Text variant="h3" className="px-6 pe-10 pt-4">
					{heading}
				</Text>
				{children === undefined || children === null ? null : (
					<ModalBody>{children}</ModalBody>
				)}
				{footer ? <ModalFooter>{footer}</ModalFooter> : null}
			</ModalContent>
		</Modal>
	);
};
