import React from "react";

import {
	AlertDialog as AlertDialogRaw,
	alertDialogVariants,
} from "@heroui/react";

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
	const dialogProps = {
		"aria-label": label ?? heading,
		"aria-describedby": descriptionId,
		"data-testid": testID,
	};
	// Inline errors can appear in several rows at once. Avoid moving focus to each one.
	const inline = isOpen === undefined ? alertDialogVariants() : undefined;
	const content = (
		<>
			<AlertDialogRaw.Header className={inline?.header()}>
				<AlertDialogRaw.Icon />
				<AlertDialogRaw.Heading className={inline?.heading()}>
					{heading}
				</AlertDialogRaw.Heading>
			</AlertDialogRaw.Header>
			<AlertDialogRaw.Body id={descriptionId} className={inline?.body()}>
				{children}
			</AlertDialogRaw.Body>
			{footer ? (
				<AlertDialogRaw.Footer className={inline?.footer()}>
					{footer}
				</AlertDialogRaw.Footer>
			) : null}
		</>
	);
	if (inline) {
		return (
			<section role="alertdialog" {...dialogProps} className={inline.dialog()}>
				{content}
			</section>
		);
	}
	return (
		<AlertDialogRaw>
			<AlertDialogRaw.Backdrop
				isOpen={isOpen}
				onOpenChange={onClose}
				isKeyboardDismissDisabled={false}
			>
				<AlertDialogRaw.Container>
					<AlertDialogRaw.Dialog {...dialogProps}>
						<AlertDialogRaw.CloseTrigger />
						{content}
					</AlertDialogRaw.Dialog>
				</AlertDialogRaw.Container>
			</AlertDialogRaw.Backdrop>
		</AlertDialogRaw>
	);
};
