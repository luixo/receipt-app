import React from "react";

import { PartButtons } from "~app/components/app/part-buttons";
import { RemoveButton } from "~app/components/remove-button";
import { Button, ButtonGroup } from "~components/button";
import { Icon } from "~components/icons";
import { SaveButton } from "~components/save-button";
import { Text } from "~components/text";
import { View } from "~components/view";

import type { Examples } from "./showcases";

const buttonVariants = [
	"primary",
	"secondary",
	"tertiary",
	"outline",
	"ghost",
	"danger",
	"danger-soft",
] as const;

const ButtonExample = () => {
	const [presses, setPresses] = React.useState(0);
	const countPress = () => setPresses((count) => count + 1);
	return (
		<>
			<View className="flex flex-row flex-wrap gap-xs">
				{buttonVariants.map((variant) => (
					<Button key={variant} variant={variant} onPress={countPress}>
						{variant}
					</Button>
				))}
			</View>
			<View className="flex-row flex-wrap items-center gap-xs">
				{(["sm", "md", "lg"] as const).map((size) => (
					<Button key={size} size={size} onPress={countPress}>
						{size}
					</Button>
				))}
			</View>
			<View className="flex-row flex-wrap items-center gap-xs">
				<Button
					isIconOnly
					variant="outline"
					aria-label="Edit"
					onPress={countPress}
				>
					<Icon name="pencil" className="size-icon-md" />
				</Button>
				<Button
					startContent={<Icon name="plus" className="size-icon-md" />}
					onPress={countPress}
				>
					Add
				</Button>
				<Button
					endContent={<Icon name="arrow-right" className="size-icon-md" />}
					onPress={countPress}
				>
					Next
				</Button>
			</View>
			<Button fullWidth variant="secondary" onPress={countPress}>
				Full width
			</Button>
			<View className="flex flex-row flex-wrap gap-xs">
				<Button isDisabled>Disabled</Button>
				<Button isPending>Loading</Button>
				<Button isPending isIconOnly aria-label="Syncing">
					<Icon name="sync" className="size-icon-md" />
				</Button>
			</View>
			<Text variant="body-sm">Presses: {presses}</Text>
		</>
	);
};

const ButtonGroupExample = () => (
	<>
		{(["primary", "secondary", "outline", "ghost", "danger"] as const).map(
			(variant) => (
				<View key={variant} className="items-start gap-2xs">
					<Text variant="body-sm">
						{variant === "danger" ? "danger (disabled)" : variant}
					</Text>
					<ButtonGroup variant={variant} isDisabled={variant === "danger"}>
						<Button>First</Button>
						<Button>Second</Button>
						<Button>Third</Button>
					</ButtonGroup>
				</View>
			),
		)}
	</>
);

const SaveButtonExample = () => {
	const [saves, setSaves] = React.useState(0);
	return (
		<>
			<SaveButton title="Save" onPress={() => setSaves((count) => count + 1)} />
			<Text>Saves: {saves}</Text>
		</>
	);
};

const PartButtonsExample = () => {
	const [parts, setParts] = React.useState(1);
	return (
		<PartButtons
			updatePart={setParts}
			downDisabled={parts <= 1}
			upDisabled={parts >= 4}
		>
			<Text>{parts} / 4</Text>
		</PartButtons>
	);
};

const RemoveButtonExample = () => {
	const [removed, setRemoved] = React.useState(0);
	const onRemove = () => setRemoved((count) => count + 1);
	return (
		<>
			<View className="flex-row flex-wrap gap-xs">
				<RemoveButton
					mutation={{ isPending: false }}
					onRemove={onRemove}
					subtitle="Lunch receipt"
				>
					Remove
				</RemoveButton>
				<RemoveButton
					mutation={{ isPending: false }}
					onRemove={onRemove}
					noConfirm
					aria-label="Remove immediately"
				/>
				<RemoveButton mutation={{ isPending: true }} onRemove={onRemove}>
					Removing
				</RemoveButton>
			</View>
			<Text>Removed: {removed}</Text>
		</>
	);
};

export const buttons = {
	"Individual buttons": ButtonExample,
	"Button groups": ButtonGroupExample,
	"Save button": SaveButtonExample,
	"Adjust shares": PartButtonsExample,
	"Remove buttons": RemoveButtonExample,
} satisfies Examples<"Buttons">;
