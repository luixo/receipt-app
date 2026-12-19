import React from "react";

import { NumberInput } from "~components/number-input";
import { Slider } from "~components/slider";
import { Text } from "~components/text";

import { Group, Section } from "./showcase-section";

const NumberInputShowcase = () => {
	const [value, setValue] = React.useState(0);
	return (
		<Section title="NumberInput">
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
		</Section>
	);
};

const SliderShowcase = () => {
	const [value, setValue] = React.useState(5);
	return (
		<Section title="Slider">
			<Slider
				label="Amount"
				minValue={0}
				maxValue={10}
				step={1}
				value={value}
				onChange={setValue}
			/>
			<Text>Value: {value}</Text>
		</Section>
	);
};

export const NumbersShowcase = () => (
	<Group title="Numbers">
		<NumberInputShowcase />
		<SliderShowcase />
	</Group>
);
