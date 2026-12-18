import { Avatar, AvatarGroup } from "~components/avatar";
import { Text } from "~components/text";
import { User } from "~components/user";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

// Hardcoded base64 image
const landscape =
	"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAABDUlEQVR42u3P0QnCQBCE4ZRiC/ZiEWIrvip2aQM+aOAgoLlc9mZnV0IG9nnn/4bX9bzpGwQQQAABBBBAAAEEEGA3gPfzVo4GOD7u5XK650cDxDEa9X7DL4DOWK13GuoAFsNY7zG0AE5JVz1sMAEwRhLgcLqMF8FIBdAZQD1m+AIQGdGAqaEC6DIsSSIA1ek6gMJg1bdHWwAnwwkwzq0DAENhAABgyASAGeMFdSMAOsPTjQNgQ2FQor0AJ4N4YwYO+C9jCvACkhnzaQ4gwbC0SwPEMdqLZACXYdkKATgNXUNRAIwBTMQC7Az4eQagbXB+TgJUGZSfqYCIE0AAAQQQQAABBBBAAAEEEECAvQI+b1JEqHw2A60AAAAASUVORK5CYII=";

const AvatarShowcase = () => (
	<Section title="Avatar">
		<View className="flex flex-row flex-wrap items-center gap-3">
			{(["sm", "md", "lg"] as const).map((size) => (
				<Avatar key={size} hashId={size} size={size} />
			))}
			<Avatar hashId="dimmed" dimmed />
		</View>
		<View className="flex-row items-center gap-3">
			<Avatar image={{ url: landscape, alt: "Sunset" }} />
			<Text>Image</Text>
			<Avatar
				image={{ url: "data:image/png;base64,AAAA", alt: "Broken image" }}
				hashId="unavailable"
			/>
			<Text>Fallback</Text>
		</View>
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
	<Section title="User" className="flex-row flex-wrap">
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

export const UserShowcase = () => (
	<Group title="User">
		<AvatarShowcase />
		<AvatarGroupShowcase />
		<UserExample />
	</Group>
);
