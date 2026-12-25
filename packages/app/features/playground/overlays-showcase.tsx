import React from "react";

import { Button } from "~components/button";
import { Card } from "~components/card";
import { ConfirmDialog } from "~components/confirm-dialog";
import { Dropdown } from "~components/dropdown";
import { Modal } from "~components/modal";
import { Overlay } from "~components/overlay";
import { ScrollView } from "~components/scroll-view";
import { Spinner } from "~components/spinner";
import { Switch } from "~components/switch";
import { Text } from "~components/text";
import { Tooltip } from "~components/tooltip";
import { View } from "~components/view";

import type { Examples } from "./showcases";

const DropdownExample = () => (
	<Dropdown
		items={[
			{ key: "edit", children: "Edit" },
			{ key: "share", children: "Share" },
		]}
	>
		<Button>Open menu</Button>
	</Dropdown>
);

const ModalExample = () => {
	const [open, setOpen] = React.useState(false);
	const [reviewing, setReviewing] = React.useState(false);
	return (
		<>
			<Button onPress={() => setOpen(true)}>Open modal</Button>
			<Modal
				label="Example modal"
				closeButton
				isOpen={open}
				onOpenChange={setOpen}
				header={<Text variant="h3">Modal heading</Text>}
			>
				<Text>Modal body</Text>
			</Modal>
			<Button onPress={() => setReviewing(true)}>Review items</Button>
			<Modal
				label="Review items"
				closeButton={false}
				isOpen={reviewing}
				onOpenChange={setReviewing}
			>
				<ScrollView className="h-48">
					{Array.from({ length: 20 }, (_, index) => (
						<Text key={index}>Item {index + 1}</Text>
					))}
				</ScrollView>
				<Button onPress={() => setReviewing(false)}>Done</Button>
			</Modal>
		</>
	);
};

const OverlayExample = () => {
	const [loading, setLoading] = React.useState(false);
	return (
		<View className="gap-md">
			<Overlay overlay={loading ? <Spinner size="lg" /> : null}>
				<Card>
					<Text>Overlay target</Text>
				</Card>
			</Overlay>
			<Switch
				aria-label="Show loading overlay"
				isSelected={loading}
				onValueChange={setLoading}
			/>
		</View>
	);
};

const TooltipExample = () => {
	const [enabled, setEnabled] = React.useState(true);
	return (
		<>
			<Tooltip content="Tooltip content" isDisabled={!enabled}>
				<View>
					<Text>Hover or press for tooltip</Text>
				</View>
			</Tooltip>
			<Switch
				aria-label="Enable tooltip"
				isSelected={enabled}
				onValueChange={setEnabled}
			/>
		</>
	);
};

const ConfirmDialogExample = () => {
	const [result, setResult] = React.useState("No decision yet");
	return (
		<>
			<ConfirmDialog
				onConfirm={() => setResult("Receipt saved")}
				title="Save receipt"
				subtitle="Everyone on the receipt will see your edits."
				confirmText="Save your changes?"
			>
				{({ openModal }) => <Button onPress={openModal}>Save changes</Button>}
			</ConfirmDialog>
			<ConfirmDialog
				title="Discard changes"
				confirmText="Discard unsaved changes?"
				subtitle="Your edits to this receipt will be lost."
				yesText="Discard"
				noText="Keep editing"
				onConfirm={() => setResult("Changes discarded")}
				onCancel={() => setResult("Editing resumed")}
			>
				{({ openModal }) => (
					<Button variant="danger-soft" onPress={openModal}>
						Discard changes
					</Button>
				)}
			</ConfirmDialog>
			<Text>{result}</Text>
		</>
	);
};

const SpinnerExample = () => (
	<View className="flex flex-row items-center gap-sm">
		{(["sm", "md", "lg"] as const).map((size) => (
			<Spinner key={size} size={size} />
		))}
	</View>
);

export const overlays = {
	"Modal dialogs": ModalExample,
	"Confirmation dialogs": ConfirmDialogExample,
	"Dropdown menu": DropdownExample,
	Tooltip: TooltipExample,
	"Loading spinners": SpinnerExample,
	"Loading overlay": OverlayExample,
} satisfies Examples<"Overlays">;
