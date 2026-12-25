import React from "react";

import { AmountBadge } from "~app/components/amount-badge";
import { DebtSyncStatus } from "~app/components/app/debt-sync-status";
import { EmailVerificationAlert } from "~app/features/email-verification/email-verification-card";
import { Avatar } from "~components/avatar";
import { Badge } from "~components/badge";
import { Button } from "~components/button";
import { DateInput } from "~components/date-input";
import { Icon } from "~components/icons";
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
import { addToast, closeToastById } from "~components/toast";
import { View } from "~components/view";

import type { Examples } from "./showcases";

const AlertExample = () => {
	const [sentTo, setSentTo] = React.useState<string>();
	return (
		<EmailVerificationAlert
			sentTo={sentTo}
			onResend={() => setSentTo("alex@example.com")}
		/>
	);
};

const BadgeExample = () => (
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
);
const AmountBadgeExample = () => (
	<View className="flex-row flex-wrap gap-8 pt-3">
		{[0, 1, 42, 123].map((amount) => (
			<AmountBadge key={amount} amount={amount}>
				<Icon name="inbox" className="size-8" />
			</AmountBadge>
		))}
	</View>
);

const toasts = [
	{
		title: "Success",
		description: "Receipt saved",
		color: "success",
		buttonVariant: "outline",
	},
	{
		title: "Warning",
		description: "This receipt has unsaved changes",
		color: "warning",
		buttonVariant: "danger-soft",
	},
	{
		title: "Error",
		description: "Could not save receipt",
		color: "danger",
		buttonVariant: "danger",
	},
	{
		title: "Reminder",
		description:
			"Two people still need to confirm their shares of Friday’s dinner before you can settle the receipt.",
		color: "default",
		buttonVariant: "secondary",
	},
] as const;

const ToastExample = () => {
	const [ids, setIds] = React.useState<string[]>([]);
	const show = (toast: (typeof toasts)[number]) => {
		const id = addToast({
			...toast,
			timeout: import.meta.env.MODE === "test" ? 0 : undefined,
		});
		if (id) {
			setIds((previous) => [...previous, id]);
		}
	};
	const closeLast = () => {
		const id = ids.at(-1);
		if (id) {
			closeToastById(id);
			setIds((previous) => previous.filter((item) => item !== id));
		}
	};
	return (
		<View className="flex-row flex-wrap gap-2">
			{toasts.map((toast) => (
				<Button
					key={toast.color}
					variant={toast.buttonVariant}
					onPress={() => show(toast)}
				>
					{toast.title}
				</Button>
			))}
			<Button onPress={closeLast} isDisabled={ids.length === 0}>
				Close last
			</Button>
		</View>
	);
};

const exampleAmount = 4200n;
const incomingAmount = 5000n;
const DebtSyncStatusExample = () => {
	const debt = {
		amount: exampleAmount,
		currencyCode: "USD",
		timestamp: Temporal.PlainDate.from("2025-01-01"),
		updatedAt: Temporal.ZonedDateTime.from("2025-01-01T12:00[UTC]"),
	} as const;
	const incoming = {
		...debt,
		amount: incomingAmount,
		updatedAt: debt.updatedAt.add({ hours: 1 }),
	};
	return (
		<>
			{(
				[
					["Synced", debt, debt],
					["Incoming", debt, incoming],
					["Outgoing", incoming, debt],
					["Not shared yet", debt, undefined],
				] as const
			).map(([label, ours, theirs]) => (
				<View key={label} className="flex-row items-center gap-8">
					<DebtSyncStatus debt={ours} theirDebt={theirs} />
					<DebtSyncStatus debt={ours} theirDebt={theirs} size="lg" />
					<Text>{label}</Text>
				</View>
			))}
		</>
	);
};

type Props = {
	children: [React.ReactElement, React.ReactElement];
};

const Pair: React.FC<Props> = ({ children: [loading, loaded] }) => (
	<View className="flex-row items-start gap-3">
		<View className="min-w-0 flex-1">{loading}</View>
		<View className="min-w-0 flex-1">{loaded}</View>
	</View>
);

const SkeletonExample = () => (
	<Pair>
		<Skeleton className="h-6 w-24 rounded-md" />
		<Text className="h-6 w-24">Dinner</Text>
	</Pair>
);

const SkeletonAvatarExample = () => (
	<Pair>
		<SkeletonAvatar />
		<Avatar hashId="Ada" />
	</Pair>
);

const SkeletonDateInputExample = () => {
	const [date, setDate] = React.useState(() =>
		Temporal.PlainDate.from("2024-02-29"),
	);
	return (
		<Pair>
			<SkeletonDateInput hideLabel className="min-w-0" />
			<DateInput value={date} onValueChange={setDate} className="min-w-0" />
		</Pair>
	);
};

const SkeletonInputExample = () => (
	<Pair>
		<SkeletonInput label="Name" className="min-w-0" skeletonClassName="w-16" />
		<Input label="Name" defaultValue="Ada" className="min-w-0" />
	</Pair>
);

const SkeletonNumberInputExample = () => (
	<Pair>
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
);

const SkeletonSwitchExample = () => (
	<Pair>
		<SkeletonSwitch aria-label="Loading notifications" />
		<Switch aria-label="Notifications" />
	</Pair>
);

export const feedback = {
	"Email verification alert": AlertExample,
	"Toast notifications": ToastExample,
	"Avatar badges": BadgeExample,
	"Count badges": AmountBadgeExample,
	"Debt sync status": DebtSyncStatusExample,
	"Text placeholder": SkeletonExample,
	"Avatar placeholder": SkeletonAvatarExample,
	"Text field placeholder": SkeletonInputExample,
	"Date field placeholder": SkeletonDateInputExample,
	"Number field placeholder": SkeletonNumberInputExample,
	"Switch placeholder": SkeletonSwitchExample,
} satisfies Examples<"Feedback">;
