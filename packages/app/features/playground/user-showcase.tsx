import React from "react";

import { DebtSyncStatus } from "~app/components/app/debt-sync-status";
import { Peer, SkeletonPeer } from "~app/components/app/peer";
import { Avatar, AvatarGroup } from "~components/avatar";
import { Text } from "~components/text";
import { User } from "~components/user";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

// Hardcoded base64 image
const landscape =
	"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAABDUlEQVR42u3P0QnCQBCE4ZRiC/ZiEWIrvip2aQM+aOAgoLlc9mZnV0IG9nnn/4bX9bzpGwQQQAABBBBAAAEEEGA3gPfzVo4GOD7u5XK650cDxDEa9X7DL4DOWK13GuoAFsNY7zG0AE5JVz1sMAEwRhLgcLqMF8FIBdAZQD1m+AIQGdGAqaEC6DIsSSIA1ek6gMJg1bdHWwAnwwkwzq0DAENhAABgyASAGeMFdSMAOsPTjQNgQ2FQor0AJ4N4YwYO+C9jCvACkhnzaQ4gwbC0SwPEMdqLZACXYdkKATgNXUNRAIwBTMQC7Az4eQagbXB+TgJUGZSfqYCIE0AAAQQQQAABBBBAAAEEEECAvQI+b1JEqHw2A60AAAAASUVORK5CYII=";

const WithDescription: React.FC<{
	title: string;
	children: ViewReactNode;
}> = ({ children, title }) => (
	<View className="flex flex-row justify-center gap-1">
		{children}
		<Text>{title}</Text>
	</View>
);

const AvatarShowcase = () => (
	<Section title="Avatar" className="items-start">
		{(["sm", "md", "lg"] as const).map((size) => (
			<WithDescription title={size} key={size}>
				<Avatar hashId={size} size={size} />
			</WithDescription>
		))}
		<WithDescription title="Dimmed">
			<Avatar hashId="dimmed" dimmed />
		</WithDescription>
		<WithDescription title="Image">
			<Avatar image={{ url: landscape, alt: "Sunset" }} />
		</WithDescription>
		<WithDescription title="Fallback">
			<Avatar
				image={{ url: "data:image/png;base64,AAAA", alt: "Broken image" }}
				hashId="unavailable"
			/>
		</WithDescription>
	</Section>
);

const AvatarGroupShowcase = () => (
	<Section title="AvatarGroup">
		<AvatarGroup size="sm">
			{["Ada", "Lin", "Sam"].map((name) => (
				<Avatar key={name} hashId={name} />
			))}
		</AvatarGroup>
		<AvatarGroup max={3}>
			{["Ada", "Lin", "Sam", "Ravi", "Jo"].map((name) => (
				<Avatar key={name} hashId={name} />
			))}
		</AvatarGroup>
	</Section>
);

const UserExample = () => (
	<Section title="User" className="items-start">
		<User
			name="Ada"
			description="With generated avatar"
			avatarProps={{ hashId: "Ada" }}
		/>
		<User name="Lin" description="Without avatar" />
		<User
			name="Alexandra María Fernández de la Cruz"
			description="Organizes the monthly team dinner and splits the receipts"
			avatarProps={{ hashId: "Alexandra" }}
		/>
	</Section>
);

const PeerShowcase = () => (
	<Section title="Peer" className="items-start">
		<Peer id="local" name="Local peer" />
		<Peer
			id="linked"
			name="Ada Chen"
			connectedUser={{
				id: "ada",
				email: "ada@example.com",
				avatarUrl: undefined,
			}}
		/>
		<Peer
			id="pictured"
			name="Lin Rivera"
			connectedUser={{
				id: "lin",
				email: "lin@example.com",
				avatarUrl: landscape,
			}}
		/>
		<SkeletonPeer />
	</Section>
);

const DebtSyncStatusShowcase = () => {
	const debt = {
		amount: 42,
		currencyCode: "USD",
		timestamp: Temporal.PlainDate.from("2025-01-01"),
		updatedAt: Temporal.ZonedDateTime.from("2025-01-01T12:00[UTC]"),
	} as const;
	const incoming = {
		...debt,
		amount: 50,
		updatedAt: debt.updatedAt.add({ hours: 1 }),
	};
	return (
		<Section title="DebtSyncStatus">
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
		</Section>
	);
};

export const UserShowcase = () => (
	<Group title="User">
		<AvatarShowcase />
		<AvatarGroupShowcase />
		<UserExample />
		<PeerShowcase />
		<DebtSyncStatusShowcase />
	</Group>
);
