import React from "react";

import { SearchBar } from "~app/components/search-bar";
import { Autocomplete } from "~components/autocomplete";
import { Button } from "~components/button";
import { DateInput } from "~components/date-input";
import { FileInput } from "~components/file-input";
import { Form } from "~components/form";
import { Icon } from "~components/icons";
import { ImageCropper } from "~components/image-cropper";
import { Input } from "~components/input";
import { Slider } from "~components/slider";
import { Text } from "~components/text";
import { View } from "~components/view";

import type { Examples } from "./showcases";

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

const AutocompleteExample = () => {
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
		<>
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
		</>
	);
};

const DateInputExample = () => {
	const [date, setDate] = React.useState<Temporal.PlainDate | undefined>();
	return (
		<>
			<DateInput value={date} onValueChange={setDate} variant="primary" />
			<DateInput value={date} onValueChange={setDate} variant="secondary" />
			<Text>Selected: {date?.toString() ?? "none"}</Text>
		</>
	);
};

const FileInputExample = () => {
	const clickRef = React.useRef<() => void>(() => undefined);
	const [image, setImage] = React.useState("");
	return (
		<>
			<FileInput onClickRef={clickRef} onFileUpdate={setImage} />
			<Button onPress={() => clickRef.current()}>Choose an image</Button>
			<Text>{image ? "File loaded" : "No file selected"}</Text>
		</>
	);
};

const FormExample = () => {
	const [submits, setSubmits] = React.useState(0);
	const formId = React.useId();
	return (
		<>
			<Form id={formId} onSubmit={() => setSubmits((count) => count + 1)}>
				<Button type="submit">Submit inside form</Button>
			</Form>
			<Button type="submit" form={formId}>
				Submit outside form
			</Button>
			<Text>Submissions: {submits}</Text>
		</>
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

const InputExample = () => {
	const [values, setValues] = React.useState<Record<string, string>>({});
	return (
		<>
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
				label="Receipt name"
				defaultValue="Friday dinner"
				isRequired
				isClearable
			/>
			<Input label="Reference" defaultValue="RCPT-0042" isReadOnly />
			<Input label="Search" hideLabel placeholder="Hidden label" />
		</>
	);
};

const PendingEdits = () => (
	<>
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
	</>
);

const Validation = () => (
	<>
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
	</>
);

const Content = () => (
	<>
		<Input
			label="Notes"
			multiline
			defaultValue={"Dinner for four\nSplit the tip equally."}
		/>
		<Input label="With description" description="Example description" />
		<Input label="Password type" type="password" defaultValue="Example123" />
		<Input
			label="With start and end content"
			startContent={<Icon name="admin" className="size-icon" />}
			endContent={<Icon name="login" className="size-icon" />}
		/>
	</>
);

const SearchBarExample = () => {
	const [query, setQuery] = React.useState("Dinner");
	return (
		<SearchBar
			aria-label="Search receipts"
			value={query}
			onValueChange={setQuery}
		/>
	);
};

const ImageCropperExample = () => {
	const clickRef = React.useRef<() => void>(() => undefined);
	const [image, setImage] = React.useState("");
	const [crop, setCrop] = React.useState({ x: 0, y: 0 });
	const [zoom, setZoom] = React.useState(1);
	const [area, setArea] = React.useState("");
	return (
		<>
			<FileInput onClickRef={clickRef} onFileUpdate={setImage} />
			<Button onPress={() => clickRef.current()}>Choose image to crop</Button>
			{image ? (
				<>
					<View className="relative h-64 w-full overflow-hidden rounded-md">
						<ImageCropper
							image={image}
							crop={crop}
							zoom={zoom}
							maxZoom={3}
							onCropChange={setCrop}
							onZoomChange={setZoom}
							onCropComplete={(_, pixels) =>
								setArea(
									`${Math.round(pixels.width)} × ${Math.round(pixels.height)}`,
								)
							}
						/>
					</View>
					<Slider
						label="Zoom"
						minValue={1}
						maxValue={3}
						step={0.1}
						value={zoom}
						onChange={setZoom}
					/>
					<Text>Crop: {area}</Text>
				</>
			) : (
				<Text>Choose an image to try the cropper</Text>
			)}
		</>
	);
};

export const inputs = {
	"Basic text inputs": InputExample,
	"Multiline text, passwords and icons": Content,
	"Pending edits": PendingEdits,
	Validation,
	"Search bar": SearchBarExample,
	Autocomplete: AutocompleteExample,
	"Date inputs": DateInputExample,
	"Form submission": FormExample,
	"File picker": FileInputExample,
	"Image cropper": ImageCropperExample,
} satisfies Examples<"Inputs">;
