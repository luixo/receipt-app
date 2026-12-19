import React from "react";

import { PartButtons } from "~app/components/app/part-buttons";
import { RemoveButton } from "~app/components/remove-button";
import { Button, ButtonGroup } from "~components/button";
import { Icon } from "~components/icons";
import { SaveButton } from "~components/save-button";
import { Text } from "~components/text";
import { View } from "~components/view";

import { buttonVariants } from "./consts";
import { Group, Section } from "./showcase-section";

const ButtonExample = () => {
	const [presses, setPresses] = React.useState(0);
	const countPress = () => setPresses((count) => count + 1);
	return (
		<Section title="Button">
			<View className="flex flex-row flex-wrap gap-2">
				{buttonVariants.map((variant) => (
					<Button key={variant} variant={variant} onPress={countPress}>
						{variant}
					</Button>
				))}
			</View>
			<View className="flex-row flex-wrap items-center gap-2">
				{(["sm", "md", "lg"] as const).map((size) => (
					<Button key={size} size={size} onPress={countPress}>
						{size}
					</Button>
				))}
			</View>
			<View className="flex-row flex-wrap items-center gap-2">
				<Button
					isIconOnly
					variant="outline"
					aria-label="Edit"
					onPress={countPress}
				>
					<Icon name="pencil" className="size-5" />
				</Button>
				<Button
					startContent={<Icon name="plus" className="size-5" />}
					onPress={countPress}
				>
					Add
				</Button>
				<Button
					endContent={<Icon name="arrow-right" className="size-5" />}
					onPress={countPress}
				>
					Next
				</Button>
			</View>
			<Button fullWidth variant="secondary" onPress={countPress}>
				Full width
			</Button>
			<View className="flex flex-row flex-wrap gap-2">
				<Button isDisabled>Disabled</Button>
				<Button isPending>Loading</Button>
				<Button isPending isIconOnly aria-label="Syncing">
					<Icon name="sync" className="size-5" />
				</Button>
			</View>
			<Text>Presses: {presses}</Text>
		</Section>
	);
};

const ButtonGroupShowcase = () => (
	<Section title="ButtonGroup" wrapperClassName="items-center">
		<Text>Primary</Text>
		<ButtonGroup variant="primary">
			<Button>First</Button>
			<Button>Second</Button>
			<Button>Third</Button>
		</ButtonGroup>
		<Text>Outline</Text>
		<ButtonGroup variant="outline">
			<Button>First</Button>
			<Button>Second</Button>
			<Button>Third</Button>
		</ButtonGroup>
		<Text>Secondary</Text>
		<ButtonGroup variant="secondary">
			<Button>First</Button>
			<Button>Second</Button>
			<Button>Third</Button>
		</ButtonGroup>
		<Text>Ghost</Text>
		<ButtonGroup variant="ghost">
			<Button>First</Button>
			<Button>Second</Button>
			<Button>Third</Button>
		</ButtonGroup>
		<Text>Danger / disabled</Text>
		<ButtonGroup variant="danger" isDisabled>
			<Button>First</Button>
			<Button>Second</Button>
			<Button>Third</Button>
		</ButtonGroup>
	</Section>
);

const SaveButtonShowcase = () => {
	const [saves, setSaves] = React.useState(0);
	return (
		<Section title="SaveButton">
			<SaveButton title="Save" onPress={() => setSaves((count) => count + 1)} />
			<Text>Saves: {saves}</Text>
		</Section>
	);
};

const PartButtonsShowcase = () => {
	const [parts, setParts] = React.useState(1);
	return (
		<Section title="PartButtons">
			<PartButtons
				updatePart={setParts}
				downDisabled={parts <= 1}
				upDisabled={parts >= 4}
			>
				<Text>{parts} / 4</Text>
			</PartButtons>
		</Section>
	);
};

const RemoveButtonShowcase = () => {
	const [removed, setRemoved] = React.useState(0);
	const onRemove = () => setRemoved((count) => count + 1);
	return (
		<Section title="RemoveButton">
			<View className="flex-row flex-wrap gap-2">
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
		</Section>
	);
};

export const ButtonShowcase = () => (
	<Group title="Buttons">
		<ButtonExample />
		<ButtonGroupShowcase />
		<SaveButtonShowcase />
		<PartButtonsShowcase />
		<RemoveButtonShowcase />
	</Group>
);
