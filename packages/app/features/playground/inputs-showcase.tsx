import React from "react";

import { SearchBar } from "~app/components/search-bar";
import { Autocomplete } from "~components/autocomplete";
import { Button } from "~components/button";
import { DateInput } from "~components/date-input";
import { FileInput } from "~components/file-input";
import { Form } from "~components/form";
import { Icon } from "~components/icons";
import { Input } from "~components/input";
import { NumberInput } from "~components/number-input";
import { Slider } from "~components/slider";
import { Text } from "~components/text";

import { Group, Section } from "./showcase-section";

const ITEMS = ["Apple", "Banana", "Cherry"];

const AutocompleteShowcase = () => {
	const [inputValue, setInputValue] = React.useState("");
	const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
	const matches = ITEMS.filter((item) =>
		item.toLowerCase().includes(inputValue.toLowerCase()),
	);
	return (
		<Section title="Autocomplete">
			<Autocomplete
				label="Fruit"
				placeholder="Search fruit"
				emptyContent="No fruit found"
				inputValue={inputValue}
				onInputChange={setInputValue}
				selectedKey={selectedKey}
				onSelectionChange={setSelectedKey}
				isClearable
			>
				{matches.length === 0
					? []
					: [
							{
								key: "fruit",
								title: "Fruit",
								items: matches.map((item) => ({
									key: item,
									textValue: item,
									children: <Text>{item}</Text>,
								})),
							},
						]}
			</Autocomplete>
			<Text>Selected: {selectedKey ?? "none"}</Text>
		</Section>
	);
};

const DateInputShowcase = () => {
	const [date, setDate] = React.useState<Temporal.PlainDate | undefined>();
	return (
		<Section title="DateInput">
			<DateInput value={date} onValueChange={setDate} variant="primary" />
			<DateInput value={date} onValueChange={setDate} variant="secondary" />
			<Text>Selected: {date?.toString() ?? "none"}</Text>
		</Section>
	);
};

const FileInputShowcase = () => {
	const clickRef = React.useRef<() => void>(() => undefined);
	const [image, setImage] = React.useState("");
	return (
		<Section title="FileInput">
			<FileInput onClickRef={clickRef} onFileUpdate={setImage} />
			<Button onPress={() => clickRef.current()}>Choose an image</Button>
			<Text>{image ? "File loaded" : "No file selected"}</Text>
		</Section>
	);
};

const FormShowcase = () => {
	const [submits, setSubmits] = React.useState(0);
	const formId = React.useId();
	return (
		<Section title="Form">
			<Form id={formId} onSubmit={() => setSubmits((count) => count + 1)}>
				<Button type="submit">Submit inside form</Button>
			</Form>
			<Button type="submit" form={formId}>
				Submit outside form
			</Button>
			<Text>Submissions: {submits}</Text>
		</Section>
	);
};

const InputShowcase = () => {
	const [values, setValues] = React.useState<Record<string, string>>({});
	return (
		<Section title="Input">
			{(["primary", "secondary"] as const).map((variant) => (
				<Input
					key={variant}
					label={variant}
					variant={variant}
					placeholder="Type here"
					value={values[variant] ?? ""}
					isClearable
					onValueChange={(value) =>
						setValues((previous) => ({ ...previous, [variant]: value }))
					}
				/>
			))}
			<Input label="Disabled" isDisabled continuousMutations />
			<Input
				label="Receipt name"
				defaultValue="Friday dinner"
				isRequired
				isClearable
			/>
			<Input label="Reference" defaultValue="RCPT-0042" isReadOnly />
			<Input label="Search" hideLabel placeholder="Hidden label" />
			<Input
				label="Email"
				defaultValue="ada@"
				isInvalid
				errorMessage="Enter a valid email address"
			/>
			<Input
				label="Nickname"
				variant="secondary"
				defaultValue="Ada"
				fieldError={{ message: "This name is already in use" }}
			/>
			<Input
				label="Notes"
				multiline
				defaultValue={"Dinner for four\nSplit the tip equally."}
			/>
			<Input label="With description" description="Example description" />
			<Input label="Password type" type="password" />
			<Input
				label="With start and end content"
				startContent={<Icon name="admin" className="size-6" />}
				endContent={<Icon name="login" className="size-6" />}
			/>
		</Section>
	);
};

const NumberInputShowcase = () => {
	const [value, setValue] = React.useState(0);
	return (
		<Section title="NumberInput">
			<NumberInput
				value={value}
				onValueChange={setValue}
				fractionDigits={2}
				minValue={0}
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

const SearchBarShowcase = () => {
	const [query, setQuery] = React.useState("Dinner");
	return (
		<Section title="SearchBar">
			<SearchBar
				aria-label="Search receipts"
				value={query}
				onValueChange={setQuery}
			/>
		</Section>
	);
};

export const InputsShowcase = () => (
	<Group title="Inputs">
		<AutocompleteShowcase />
		<DateInputShowcase />
		<FileInputShowcase />
		<FormShowcase />
		<InputShowcase />
		<NumberInputShowcase />
		<SliderShowcase />
		<SearchBarShowcase />
	</Group>
);
