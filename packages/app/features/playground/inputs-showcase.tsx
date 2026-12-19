import React from "react";

import { SearchBar } from "~app/components/search-bar";
import { Autocomplete } from "~components/autocomplete";
import { Button } from "~components/button";
import { DateInput } from "~components/date-input";
import { FileInput } from "~components/file-input";
import { Form } from "~components/form";
import { Icon } from "~components/icons";
import { Input } from "~components/input";
import { Text } from "~components/text";

import { Group, Section } from "./showcase-section";

const FRUIT = [
	{ title: "Orchard", items: ["Apple", "Cherry", "Pear"] },
	{ title: "Citrus", items: ["Lemon", "Orange"] },
].map(({ title, items }) => ({
	key: title,
	title,
	items: items.map((item) => ({
		key: item,
		textValue: item,
		children: <Text>{item}</Text>,
	})),
}));

const AutocompleteShowcase = () => {
	const [inputValue, setInputValue] = React.useState("");
	const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
	const query = inputValue.toLowerCase();
	const matches = FRUIT.map((group) => ({
		...group,
		items: group.items.filter(({ textValue }) =>
			textValue.toLowerCase().includes(query),
		),
	})).filter(({ items }) => items.length !== 0);
	return (
		<Section title="Autocomplete">
			<Autocomplete
				label="Fruit"
				placeholder="Search fruit"
				emptyContent="No fruit found"
				inputValue={inputValue}
				onInputChange={setInputValue}
				selectedKey={selectedKey}
				onSelectionChange={(key) => {
					setSelectedKey(key);
					if (key !== null) {
						setInputValue(key);
					}
				}}
				isClearable
			>
				{matches}
			</Autocomplete>
			<Text>Selected: {selectedKey ?? "none"}</Text>
			<Autocomplete
				label="Locked"
				isDisabled
				emptyContent="No fruit found"
				inputValue="Orange"
				selectedKey="Orange"
				onSelectionChange={() => undefined}
			>
				{FRUIT}
			</Autocomplete>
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

const pendingMutation = {
	status: "pending",
	context: undefined,
	data: undefined,
	error: null,
	failureCount: 0,
	failureReason: null,
	isPaused: false,
	variables: undefined,
	submittedAt: 0,
} as const;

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
			<Input
				label="Disabled"
				isDisabled
				continuousMutations
				mutation={pendingMutation}
			/>
			<Input
				label="Saving name"
				defaultValue="Dinner"
				mutation={pendingMutation}
			/>
			<Input
				label="Autosaving notes"
				defaultValue="Split evenly"
				mutation={pendingMutation}
				continuousMutations
			/>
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
				fieldError={[
					{ message: "Use at least four characters" },
					{ message: "This name is already in use" },
				]}
			/>
			<Input
				label="Notes"
				multiline
				defaultValue={"Dinner for four\nSplit the tip equally."}
			/>
			<Input label="With description" description="Example description" />
			<Input label="Password type" type="password" defaultValue="Example123" />
			<Input
				label="With start and end content"
				startContent={<Icon name="admin" className="size-6" />}
				endContent={<Icon name="login" className="size-6" />}
			/>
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
		<SearchBarShowcase />
	</Group>
);
