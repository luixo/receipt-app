import React from "react";

import { EmptyCard } from "~app/components/empty-card";
import { ErrorMessage } from "~app/components/error-message";
import { Accordion, AccordionItem } from "~components/accordion";
import { Button } from "~components/button";
import { Card } from "~components/card";
import { Divider } from "~components/divider";
import { Icon } from "~components/icons";
import { ScrollView } from "~components/scroll-view";
import { Text } from "~components/text";
import { View } from "~components/view";

import type { Examples } from "./showcases";

const AccordionExample = () => (
	<Accordion>
		{["First", "Second"].map((title) => (
			<AccordionItem key={title} textValue={title} title={<Text>{title}</Text>}>
				<Text>{title} panel content</Text>
			</AccordionItem>
		))}
	</Accordion>
);

const CardExample = () => {
	const [expanded, setExpanded] = React.useState(false);
	return (
		<>
			<Card
				header={<Text variant="h3">Card header</Text>}
				footer={<Text>Card footer</Text>}
			>
				<Text>Card body</Text>
			</Card>
			<Card>
				<Text>Body only</Text>
			</Card>
			<Card onPress={() => setExpanded((previous) => !previous)}>
				<Text>{expanded ? "Dinner for four" : "Press for details"}</Text>
			</Card>
		</>
	);
};

const DividerExample = () => (
	<>
		<Text>Above</Text>
		<Divider />
		<Text>Below</Text>
	</>
);

const ScrollViewExample = () => (
	<ScrollView className="h-28 rounded-md border-(length:--border-width) p-inset-xs">
		{Array.from({ length: 12 }, (_, index) => (
			<Text key={index}>Scrollable row {index + 1}</Text>
		))}
	</ScrollView>
);

const ViewExample = () => (
	<View testID="styled-container" className="rounded-md bg-blue-500 p-inset-sm">
		<Text>Styled container</Text>
	</View>
);

const EmptyCardExample = () => {
	const [filtered, setFiltered] = React.useState(true);
	return (
		<EmptyCard
			title={filtered ? "No matching receipts" : "No receipts yet"}
			startContent={<Icon name="inbox" className="size-icon-2xl self-center" />}
			endContent={
				<Button
					variant="outline"
					className="self-center"
					onPress={() => setFiltered(!filtered)}
				>
					{filtered ? "Clear filters" : "Apply filters"}
				</Button>
			}
		/>
	);
};

const ErrorMessageExample = () => {
	const [failed, setFailed] = React.useState(true);
	return (
		<>
			{failed ? (
				<ErrorMessage
					title="Could not save receipt"
					message="Check your connection and try again."
					button={{ text: "Retry", onPress: () => setFailed(false) }}
				/>
			) : (
				<Button variant="outline" onPress={() => setFailed(true)}>
					Show error again
				</Button>
			)}
		</>
	);
};

export const layout = {
	"Card variants": CardExample,
	Accordion: AccordionExample,
	"Empty state": EmptyCardExample,
	"Error with retry": ErrorMessageExample,
	"Styled container": ViewExample,
	Divider: DividerExample,
	"Scrollable area": ScrollViewExample,
} satisfies Examples<"Layout">;
