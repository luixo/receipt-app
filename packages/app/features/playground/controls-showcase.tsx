import React from "react";

import type { Direction } from "~app/components/app/sign-button-group";
import { SignButtonGroup } from "~app/components/app/sign-button-group";
import { Avatar } from "~components/avatar";
import { Checkbox } from "~components/checkbox";
import { Icon } from "~components/icons";
import { NumberInput } from "~components/number-input";
import { Select } from "~components/select";
import { Slider } from "~components/slider";
import { Switch } from "~components/switch";
import { Text } from "~components/text";
import { View } from "~components/view";

import type { Examples } from "./showcases";

const CheckboxExample = () => {
	const [selected, setSelected] = React.useState<Record<string, boolean>>({
		primary: true,
		secondary: true,
		custom: true,
	});
	return (
		<View className="flex flex-row flex-wrap gap-sm">
			{(["primary", "secondary"] as const).map((variant) => (
				<Checkbox
					key={variant}
					variant={variant}
					isSelected={Boolean(selected[variant])}
					onValueChange={(value) =>
						setSelected((previous) => ({ ...previous, [variant]: value }))
					}
				>
					{variant}
				</Checkbox>
			))}
			<Checkbox>Unchecked</Checkbox>
			<Checkbox isIndeterminate>Indeterminate</Checkbox>
			<Checkbox isDisabled>Disabled</Checkbox>
			<Checkbox isSelected isDisabled>
				Disabled selected
			</Checkbox>
			<Checkbox
				isSelected={Boolean(selected.custom)}
				onValueChange={(custom) =>
					setSelected((previous) => ({ ...previous, custom }))
				}
				// oxlint-disable-next-line react/no-unstable-nested-components
				icon={({ isSelected }) => (
					<Icon name={isSelected ? "moon" : "sun"} className="size-icon-xs" />
				)}
			>
				Custom icon
			</Checkbox>
		</View>
	);
};

const SwitchExample = () => {
	const [selected, setSelected] = React.useState<Record<string, boolean>>({
		md: true,
	});
	return (
		<View className="flex flex-row flex-wrap items-center gap-sm">
			{(["sm", "md", "lg"] as const).map((size) => (
				<View key={size} className="flex items-center gap-2xs">
					<Switch
						aria-label={`${size} switch`}
						size={size}
						isSelected={Boolean(selected[size])}
						onValueChange={(value) =>
							setSelected((previous) => ({ ...previous, [size]: value }))
						}
					/>
					<Text>{size} size</Text>
				</View>
			))}
			<View className="flex items-center gap-2xs">
				<Switch
					aria-label="Switch with icon"
					isSelected={Boolean(selected.icon)}
					thumbIcon={<Icon name="sun" className="size-icon-sm" />}
					onValueChange={(value) =>
						setSelected((previous) => ({ ...previous, icon: value }))
					}
				/>
				<Text>With thumb icon</Text>
			</View>
			<View className="flex items-center gap-2xs">
				<Switch aria-label="Disabled switch" isSelected isDisabled />
				<Text>Disabled</Text>
			</View>
			<View className="flex items-center gap-2xs">
				<Switch aria-label="Read-only switch" isSelected isReadOnly />
				<Text>Read-only</Text>
			</View>
		</View>
	);
};

const SignButtonGroupExample = () => {
	const [direction, setDirection] = React.useState<Direction>("positive");
	return (
		<>
			<SignButtonGroup
				direction={direction}
				isPending={false}
				onUpdate={setDirection}
			/>
			<SignButtonGroup
				direction="negative"
				isPending={false}
				disabled
				onUpdate={setDirection}
			/>
			<SignButtonGroup
				direction={direction}
				isPending
				onUpdate={setDirection}
			/>
		</>
	);
};

const ITEMS = [
	"Apple",
	"Banana",
	"Cherry",
	"Passion fruit",
	"Blood orange",
].map((item) => ({ item }));

type Props = {
	label: string;
	initial: string[];
	multiple?: boolean;
};

const FruitSelect: React.FC<Props> = ({ label, initial, multiple }) => {
	const [selectedKeys, setSelectedKeys] = React.useState(initial);
	return (
		<View className="gap-2xs">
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
					<View key={item} className="flex flex-row items-center gap-xs">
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

const SelectExample = () => (
	<>
		<FruitSelect label="Fruit" initial={[]} multiple />
		<FruitSelect label="Favorite" initial={["Apple"]} />
		<FruitSelect
			label="Basket"
			initial={["Apple", "Cherry", "Passion fruit", "Blood orange"]}
			multiple
		/>
	</>
);

const NumberInputExample = () => {
	const [value, setValue] = React.useState(0);
	return (
		<>
			<NumberInput
				label="Discount (0–100)"
				value={value}
				onValueChange={setValue}
				fractionDigits={2}
				minValue={0}
				maxValue={100}
			/>
			<Text>Value: {value}</Text>
			<NumberInput
				label="Quantity"
				defaultValue={123_456_789.125}
				fractionDigits={3}
			/>
			<NumberInput
				label="Refund"
				defaultValue={-42.5}
				fractionDigits={2}
				formatOptions={{ style: "currency", currency: "USD" }}
				isReadOnly
			/>
			<NumberInput
				label="Share"
				defaultValue={-1}
				fractionDigits={2}
				isInvalid
				errorMessage="Enter a positive amount"
			/>
			<NumberInput
				label="Locked price"
				defaultValue={12.5}
				fractionDigits={2}
				isDisabled
			/>
			<NumberInput
				label="Parts"
				className="w-28 min-w-0"
				variant="secondary"
				defaultValue={12}
				minValue={1}
				maxValue={12}
				fractionDigits={0}
				endContent={<Text className="shrink-0 whitespace-nowrap">/ 12</Text>}
			/>
		</>
	);
};

const SliderExample = () => {
	const [value, setValue] = React.useState(5);
	const [limit, setLimit] = React.useState(10);
	const [zoom, setZoom] = React.useState(1);
	return (
		<>
			<Slider
				label="Amount"
				minValue={0}
				maxValue={10}
				step={1}
				value={value}
				onChange={setValue}
			/>
			<Text>Value: {value}</Text>
			<Slider label="Limit" maxValue={10} value={limit} onChange={setLimit} />
			<Text>Limit: {limit}</Text>
			<View className="h-40 flex-row items-center gap-md">
				<Slider
					label="Zoom"
					orientation="vertical"
					minValue={1}
					maxValue={5}
					value={zoom}
					onChange={setZoom}
				/>
				<Text>Zoom: {zoom}</Text>
			</View>
		</>
	);
};

export const controls = {
	Checkboxes: CheckboxExample,
	Switches: SwitchExample,
	"Single and multiple selection": SelectExample,
	"Who paid": SignButtonGroupExample,
	"Number inputs": NumberInputExample,
	Sliders: SliderExample,
} satisfies Examples<"Controls">;
