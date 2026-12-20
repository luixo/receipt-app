import React from "react";

import { Avatar } from "~components/avatar";
import { Button } from "~components/button";
import { Card } from "~components/card";
import { ConfirmDialog } from "~components/confirm-dialog";
import { Dropdown } from "~components/dropdown";
import { Modal } from "~components/modal";
import { Overlay } from "~components/overlay";
import { ScrollView } from "~components/scroll-view";
import { Select } from "~components/select";
import { Spinner } from "~components/spinner";
import { Switch } from "~components/switch";
import { Text } from "~components/text";
import { addToast, closeToastById } from "~components/toast";
import { Tooltip } from "~components/tooltip";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

const ITEMS = [
	"Apple",
	"Banana",
	"Cherry",
	"Passion fruit",
	"Blood orange",
].map((item) => ({ item }));

const DropdownShowcase = () => (
	<Section title="Dropdown">
		<Dropdown
			items={[
				{ key: "edit", children: "Edit" },
				{ key: "share", children: "Share" },
			]}
		>
			<Button>Open menu</Button>
		</Dropdown>
	</Section>
);

type Props = {
	label: string;
	initial: string[];
	multiple?: boolean;
};

const FruitSelect: React.FC<Props> = ({ label, initial, multiple }) => {
	const [selectedKeys, setSelectedKeys] = React.useState(initial);
	return (
		<View className="gap-1">
			<Select
				label={label}
				placeholder="Choose fruit"
				items={ITEMS}
				disabledKeys={["Banana"]}
				disallowEmptySelection={initial.length !== 0}
				selectedKeys={selectedKeys}
				onSelectionChange={setSelectedKeys}
				selectionMode={multiple ? "multiple" : "single"}
				getKey={({ item }) => item}
				getTextValue={({ item }) => item}
				renderValue={(items) => items.map(({ item }) => item).join(", ")}
			>
				{({ item }) => (
					<View key={item} className="flex flex-row items-center gap-2">
						<Avatar hashId={item} size="sm" />
						<Text>{item}</Text>
					</View>
				)}
			</Select>
			<Text>
				{label}: {selectedKeys.join(", ") || "none"}
			</Text>
		</View>
	);
};

const SelectShowcase = () => (
	<Section title="Select">
		<FruitSelect label="Fruit" initial={[]} multiple />
		<FruitSelect label="Favorite" initial={["Apple"]} />
		<FruitSelect
			label="Basket"
			initial={["Apple", "Cherry", "Passion fruit", "Blood orange"]}
			multiple
		/>
	</Section>
);

const ModalShowcase = () => {
	const [open, setOpen] = React.useState(false);
	const [reviewing, setReviewing] = React.useState(false);
	return (
		<Section title="Modal">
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
		</Section>
	);
};

const OverlayShowcase = () => {
	const [loading, setLoading] = React.useState(false);
	return (
		<Section title="Overlay">
			<Overlay overlay={loading ? <Spinner size="lg" /> : null}>
				<Card header={<Text>Overlay target</Text>}>
					<Text>Toggle the loading layer</Text>
				</Card>
			</Overlay>
			<Switch isSelected={loading} onValueChange={setLoading} />
		</Section>
	);
};

const toasts = [
	{
		title: "Success",
		description: "Receipt saved",
		color: "success",
		buttonVariant: "outline",
	},
	{
		title: "Warning",
		description: "This receipt has unsaved changes",
		color: "warning",
		buttonVariant: "danger-soft",
	},
	{
		title: "Error",
		description: "Could not save receipt",
		color: "danger",
		buttonVariant: "danger",
	},
	{
		title: "Reminder",
		description:
			"Two people still need to confirm their shares of Friday’s dinner before you can settle the receipt.",
		color: "default",
		buttonVariant: "secondary",
	},
] as const;

const ToastShowcase = () => {
	const [ids, setIds] = React.useState<string[]>([]);
	const show = (toast: (typeof toasts)[number]) => {
		const id = addToast({
			...toast,
			timeout: import.meta.env.MODE === "test" ? 0 : undefined,
		});
		if (id) {
			setIds((previous) => [...previous, id]);
		}
	};
	const closeLast = () => {
		const id = ids.at(-1);
		if (id) {
			closeToastById(id);
			setIds((previous) => previous.filter((item) => item !== id));
		}
	};
	return (
		<Section title="Toast">
			<View className="flex-row flex-wrap gap-2">
				{toasts.map((toast) => (
					<Button
						key={toast.color}
						variant={toast.buttonVariant}
						onPress={() => show(toast)}
					>
						{toast.title}
					</Button>
				))}
				<Button onPress={closeLast} isDisabled={ids.length === 0}>
					Close last
				</Button>
			</View>
		</Section>
	);
};

const TooltipShowcase = () => {
	const [enabled, setEnabled] = React.useState(true);
	return (
		<Section title="Tooltip">
			<Tooltip content="Tooltip content" isDisabled={!enabled}>
				<View>
					<Text>Hover or press for tooltip</Text>
				</View>
			</Tooltip>
			<Switch isSelected={enabled} onValueChange={setEnabled} />
		</Section>
	);
};

const ConfirmDialogShowcase = () => {
	const [result, setResult] = React.useState("No decision yet");
	return (
		<Section title="ConfirmDialog">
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
		</Section>
	);
};

export const DialogShowcase = () => (
	<Group title="Dialog">
		<DropdownShowcase />
		<SelectShowcase />
		<ModalShowcase />
		<OverlayShowcase />
		<ToastShowcase />
		<TooltipShowcase />
		<ConfirmDialogShowcase />
	</Group>
);
