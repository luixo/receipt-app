import React from "react";

import { AlertDialog as AlertDialogRaw } from "@heroui/react";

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
	return (
		<AlertDialogRaw>
			<AlertDialogRaw.Backdrop
				isOpen={isOpen}
				onOpenChange={onClose}
				isKeyboardDismissDisabled={false}
			>
				<AlertDialogRaw.Container>
					<AlertDialogRaw.Dialog
						aria-label={label ?? heading}
						aria-describedby={descriptionId}
						data-testid={testID}
					>
						<AlertDialogRaw.CloseTrigger />
						<AlertDialogRaw.Header>
							<AlertDialogRaw.Icon />
							<AlertDialogRaw.Heading className="wrap-anywhere">
								{heading}
							</AlertDialogRaw.Heading>
						</AlertDialogRaw.Header>
						<AlertDialogRaw.Body id={descriptionId}>
							{children}
						</AlertDialogRaw.Body>
						{footer ? (
							<AlertDialogRaw.Footer>{footer}</AlertDialogRaw.Footer>
						) : null}
					</AlertDialogRaw.Dialog>
				</AlertDialogRaw.Container>
			</AlertDialogRaw.Backdrop>
		</AlertDialogRaw>
	);
};
