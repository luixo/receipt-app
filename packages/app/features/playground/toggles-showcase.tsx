import React from "react";

import type { Direction } from "~app/components/app/sign-button-group";
import { SignButtonGroup } from "~app/components/app/sign-button-group";
import { Checkbox } from "~components/checkbox";
import { Icon } from "~components/icons";
import { Switch } from "~components/switch";
import { Text } from "~components/text";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

const CheckboxShowcase = () => {
	const [selected, setSelected] = React.useState<Record<string, boolean>>({
		primary: true,
		secondary: true,
		custom: true,
	});
	return (
		<Section title="Checkbox">
			<View className="flex flex-row flex-wrap gap-3">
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
						<Icon name={isSelected ? "moon" : "sun"} className="size-3" />
					)}
				>
					Custom icon
				</Checkbox>
			</View>
		</Section>
	);
};

const SwitchShowcase = () => {
	const [selected, setSelected] = React.useState<Record<string, boolean>>({
		md: true,
	});
	return (
		<Section title="Switch">
			<View className="flex flex-row flex-wrap items-center gap-3">
				{(["sm", "md", "lg"] as const).map((size) => (
					<View key={size} className="flex items-center gap-1">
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
				<View className="flex items-center gap-1">
					<Switch
						aria-label="Switch with icon"
						isSelected={Boolean(selected.icon)}
						thumbIcon={<Icon name="sun" className="size-4" />}
						onValueChange={(value) =>
							setSelected((previous) => ({ ...previous, icon: value }))
						}
					/>
					<Text>With thumb icon</Text>
				</View>
				<View className="flex items-center gap-1">
					<Switch aria-label="Disabled switch" isSelected isDisabled />
					<Text>Disabled</Text>
				</View>
				<View className="flex items-center gap-1">
					<Switch aria-label="Read-only switch" isSelected isReadOnly />
					<Text>Read-only</Text>
				</View>
			</View>
		</Section>
	);
};

const SignButtonGroupShowcase = () => {
	const [direction, setDirection] = React.useState<Direction>("positive");
	return (
		<Section title="SignButtonGroup">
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
		</Section>
	);
};

export const TogglesShowcase = () => (
	<Group title="Toggles">
		<CheckboxShowcase />
		<SwitchShowcase />
		<SignButtonGroupShowcase />
	</Group>
);
