import React from "react";

import { Peer, SkeletonPeer } from "~app/components/app/peer";
import { Avatar, AvatarGroup } from "~components/avatar";
import { Text } from "~components/text";
import { User } from "~components/user";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

import type { Examples } from "./showcases";

// Hardcoded base64 image
const landscape =
	"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAABDUlEQVR42u3P0QnCQBCE4ZRiC/ZiEWIrvip2aQM+aOAgoLlc9mZnV0IG9nnn/4bX9bzpGwQQQAABBBBAAAEEEGA3gPfzVo4GOD7u5XK650cDxDEa9X7DL4DOWK13GuoAFsNY7zG0AE5JVz1sMAEwRhLgcLqMF8FIBdAZQD1m+AIQGdGAqaEC6DIsSSIA1ek6gMJg1bdHWwAnwwkwzq0DAENhAABgyASAGeMFdSMAOsPTjQNgQ2FQor0AJ4N4YwYO+C9jCvACkhnzaQ4gwbC0SwPEMdqLZACXYdkKATgNXUNRAIwBTMQC7Az4eQagbXB+TgJUGZSfqYCIE0AAAQQQQAABBBBAAAEEEECAvQI+b1JEqHw2A60AAAAASUVORK5CYII=";

const WithDescription: React.FC<{
	title: string;
	children: ViewReactNode;
}> = ({ children, title }) => (
	<View className="w-16 items-center justify-end gap-2xs">
		{children}
		<Text variant="body-sm">{title}</Text>
	</View>
);

const AvatarExample = () => (
	<View className="flex-row flex-wrap gap-md">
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
	</View>
);

const AvatarGroupExample = () => (
	<>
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
	</>
);

const UserExample = () => (
	<>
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
	</>
);

const PeerExample = () => (
	<>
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
	</>
);

export const people = {
	"Avatar sizes and fallbacks": AvatarExample,
	"Avatar groups": AvatarGroupExample,
	"User profiles": UserExample,
	"Peer profiles": PeerExample,
} satisfies Examples<"People">;
