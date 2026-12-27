import React from "react";

import { AlertDialog as AlertDialogRaw } from "@heroui/react";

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
				className="flex w-full min-w-0 flex-col gap-sm rounded-3xl bg-surface p-inset-lg shadow-md"
			>
				<div className="flex items-center gap-xs">
					<div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
						<Icon name="warning" className="size-icon-md" />
					</div>
					<Text variant="h3" className="wrap-anywhere">
						{heading}
					</Text>
				</div>
				<div
					id={descriptionId}
					className="mt-xs flex flex-col wrap-anywhere text-muted"
				>
					{children}
				</div>
				{footer ? (
					<div className="mt-lg flex flex-wrap justify-end gap-xs">
						{footer}
					</div>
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
