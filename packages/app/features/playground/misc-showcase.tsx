import React from "react";

import { AmountBadge } from "~app/components/amount-badge";
import { AppVersion } from "~app/components/app-version";
import { EmptyCard } from "~app/components/empty-card";
import { ErrorMessage } from "~app/components/error-message";
import { EmailVerificationAlert } from "~app/features/email-verification/email-verification-card";
import { Accordion, AccordionItem } from "~components/accordion";
import { Avatar } from "~components/avatar";
import { Badge } from "~components/badge";
import { Button } from "~components/button";
import { Card } from "~components/card";
import { ConfirmDialog } from "~components/confirm-dialog";
import { Divider } from "~components/divider";
import { FileInput } from "~components/file-input";
import { Icon } from "~components/icons";
import { ImageCropper } from "~components/image-cropper";
import { Pagination } from "~components/pagination";
import { ScrollView } from "~components/scroll-view";
import { Slider } from "~components/slider";
import { Spinner } from "~components/spinner";
import { Text } from "~components/text";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

const AccordionShowcase = () => (
	<Section title="Accordion">
		<Accordion>
			{["First", "Second"].map((title) => (
				<AccordionItem
					key={title}
					textValue={title}
					title={<Text>{title}</Text>}
				>
					<Text>{title} panel content</Text>
				</AccordionItem>
			))}
		</Accordion>
	</Section>
);

const AlertShowcase = () => {
	const [sentTo, setSentTo] = React.useState<string>();
	return (
		<Section title="Alert">
			<EmailVerificationAlert
				sentTo={sentTo}
				onResend={() => setSentTo("alex@example.com")}
			/>
		</Section>
	);
};

const BadgeShowcase = () => (
	<Section title="Badge">
		<View className="flex flex-row flex-wrap gap-6">
			{(["accent", "default", "success", "warning", "danger"] as const).map(
				(color, index) => (
					<Badge
						key={color}
						color={color}
						content={["", 3, "999+", "foo", "bar"][index]}
						className="flex"
					>
						<Avatar hashId={color === "accent" ? "primary" : color} />
					</Badge>
				),
			)}
		</View>
		<View className="flex-row flex-wrap gap-8 pt-3">
			{[0, 1, 42, 123].map((amount) => (
				<AmountBadge key={amount} amount={amount}>
					<Icon name="inbox" className="size-8" />
				</AmountBadge>
			))}
		</View>
	</Section>
);

const CardShowcase = () => {
	const [expanded, setExpanded] = React.useState(false);
	return (
		<Section title="Card">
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
		</Section>
	);
};

const DividerShowcase = () => (
	<Section title="Divider">
		<Text>Above</Text>
		<Divider />
		<Text>Below</Text>
	</Section>
);

const ImageCropperShowcase = () => {
	const clickRef = React.useRef<() => void>(() => undefined);
	const [image, setImage] = React.useState("");
	const [crop, setCrop] = React.useState({ x: 0, y: 0 });
	const [zoom, setZoom] = React.useState(1);
	const [area, setArea] = React.useState("");
	return (
		<Section title="Image Cropper">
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
		</Section>
	);
};

const PaginationShowcase = () => {
	const [page, setPage] = React.useState(1);
	const [middle, setMiddle] = React.useState(10);
	const [last, setLast] = React.useState(3);
	return (
		<Section title="Pagination">
			<Pagination total={20} siblings={0} page={page} onChange={setPage} />
			<Text>Page: {page}</Text>
			<Pagination total={20} siblings={0} page={middle} onChange={setMiddle} />
			<Pagination total={3} page={last} onChange={setLast} showControls />
			<Pagination total={3} page={2} showControls isDisabled />
		</Section>
	);
};

const ScrollViewShowcase = () => (
	<Section title="Scroll view">
		<ScrollView className="h-28 rounded-md border p-2">
			{Array.from({ length: 12 }, (_, index) => (
				<Text key={index}>Scrollable row {index + 1}</Text>
			))}
		</ScrollView>
	</Section>
);

const SpinnerShowcase = () => (
	<Section title="Spinner">
		<View className="flex flex-row items-center gap-3">
			{(["sm", "md", "lg"] as const).map((size) => (
				<Spinner key={size} size={size} />
			))}
		</View>
	</Section>
);

const ViewShowcase = () => (
	<Section title="View">
		<View className="rounded-md bg-blue-500 p-3">
			<Text>Styled container</Text>
		</View>
	</Section>
);

const EmptyCardShowcase = () => {
	const [filtered, setFiltered] = React.useState(true);
	return (
		<Section title="Empty card">
			<EmptyCard
				title={filtered ? "No matching receipts" : "No receipts yet"}
				startContent={<Icon name="inbox" className="size-10 self-center" />}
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
		</Section>
	);
};

const ErrorMessageShowcase = () => {
	const [failed, setFailed] = React.useState(true);
	return (
		<Section title="Error message">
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
		</Section>
	);
};

const ConfirmDialogShowcase = () => {
	const [confirmed, setConfirmed] = React.useState(false);
	return (
		<Section title="Confirm dialog">
			<ConfirmDialog
				onConfirm={() => setConfirmed(true)}
				title="Confirming a thing"
				subtitle="This will change things"
				confirmText="Are you sure?"
			>
				{({ openModal }) => <Button onPress={openModal}>Click me</Button>}
			</ConfirmDialog>
			{confirmed ? <Text>Confirmed</Text> : null}
		</Section>
	);
};

export const MiscShowcase = () => (
	<Group title="Misc">
		<AccordionShowcase />
		<AlertShowcase />
		<BadgeShowcase />
		<CardShowcase />
		<DividerShowcase />
		<ImageCropperShowcase />
		<PaginationShowcase />
		<ScrollViewShowcase />
		<SpinnerShowcase />
		<ViewShowcase />
		<EmptyCardShowcase />
		<ErrorMessageShowcase />
		<ConfirmDialogShowcase />
		<AppVersion />
	</Group>
);
