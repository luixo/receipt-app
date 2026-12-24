import React from "react";

import { AlertDialog as AlertDialogRaw } from "@heroui/react";

import { Icon } from "~components/icons";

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
				className="flex w-full min-w-0 flex-col gap-3 rounded-3xl bg-surface p-6 shadow-md"
			>
				<div className="flex items-center gap-2">
					<div className="flex size-10 items-center justify-center rounded-full bg-danger/10 text-danger">
						<Icon name="warning" className="size-5" />
					</div>
					<h3 className="text-xl font-medium">{heading}</h3>
				</div>
				<div
					id={descriptionId}
					className="mt-2 flex flex-col wrap-anywhere text-muted"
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
							<AlertDialogRaw.Heading>{heading}</AlertDialogRaw.Heading>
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
