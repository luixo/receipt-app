import React from "react";

import { Avatar } from "~components/avatar";
import { DateInput } from "~components/date-input";
import { Input } from "~components/input";
import { NumberInput } from "~components/number-input";
import { Skeleton } from "~components/skeleton";
import { SkeletonAvatar } from "~components/skeleton-avatar";
import { SkeletonDateInput } from "~components/skeleton-date-input";
import { SkeletonInput } from "~components/skeleton-input";
import { SkeletonNumberInput } from "~components/skeleton-number-input";
import { SkeletonSwitch } from "~components/skeleton-switch";
import { Switch } from "~components/switch";
import { Text } from "~components/text";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

type Props = {
	title: string;
	children: [React.ReactElement, React.ReactElement];
};

const Pair: React.FC<Props> = ({ title, children: [loading, loaded] }) => (
	<Section title={title} className="flex-row items-start gap-3">
		<View className="min-w-0 flex-1">{loading}</View>
		<View className="min-w-0 flex-1">{loaded}</View>
	</Section>
);

export const SkeletonShowcase = () => {
	const [date, setDate] = React.useState(() =>
		Temporal.PlainDate.from("2024-02-29"),
	);
	return (
		<Group title="Skeleton">
			<Pair title="Skeleton">
				<Skeleton className="h-6 w-24 rounded-md" />
				<Text className="h-6 w-24">Dinner</Text>
			</Pair>
			<Pair title="SkeletonAvatar">
				<SkeletonAvatar />
				<Avatar hashId="Ada" />
			</Pair>
			<Pair title="SkeletonDateInput">
				<SkeletonDateInput hideLabel className="min-w-0" />
				<DateInput value={date} onValueChange={setDate} className="min-w-0" />
			</Pair>
			<Pair title="SkeletonInput">
				<SkeletonInput
					label="Name"
					className="min-w-0"
					skeletonClassName="w-16"
				/>
				<Input label="Name" defaultValue="Ada" className="min-w-0" />
			</Pair>
			<Pair title="SkeletonNumberInput">
				<SkeletonNumberInput
					label="Price"
					className="min-w-0"
					skeletonClassName="w-16"
				/>
				<NumberInput
					label="Price"
					defaultValue={42.5}
					fractionDigits={2}
					className="min-w-0"
				/>
			</Pair>
			<Pair title="SkeletonSwitch">
				<SkeletonSwitch aria-label="Loading notifications" />
				<Switch aria-label="Notifications" />
			</Pair>
		</Group>
	);
};
