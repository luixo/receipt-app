import React from "react";
import { Image, Pressable } from "react-native";

import { Avatar as AvatarRaw } from "heroui-native/avatar";
import { Grayscale } from "react-native-color-matrix-image-filters";
import * as svg from "react-native-svg";

import { BeamAvatar } from "~components/beam-avatar";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";

import type { GroupProps, Props } from "./avatar";

const AvatarGroupProvider = React.createContext<{
	size?: Props["size"];
} | null>(null);

const avatarComponents: React.ComponentProps<typeof BeamAvatar>["components"] =
	{
		Svg: (props) => <svg.Svg {...props} />,
		Rect: (props) => <svg.Rect {...props} />,
		G: (props) => <svg.G {...props} />,
		Path: (props) => <svg.Path {...props} />,
		Filter: (props) => <svg.Filter {...props} />,
		FeColorMatrix: (props) => <svg.FeColorMatrix {...props} />,
	};

export const Avatar: React.FC<Props> = ({
	size,
	className,
	dimmed,
	fallback,
	image,
	hashId,
	onPress,
	testID = "user-avatar",
}) => {
	const avatarGroupContext = React.use(AvatarGroupProvider);
	const contextSize = avatarGroupContext?.size ?? size;
	const [actualSize, setActualSize] = React.useState(0);
	const imageElement = image ? (
		<Image
			source={{ uri: image.url }}
			style={{ width: actualSize, height: actualSize }}
		/>
	) : null;
	return (
		<AvatarRaw
			size={contextSize}
			className={cn(className, avatarGroupContext ? "-ml-xs" : undefined)}
			alt={image?.alt ?? ""}
			onLayout={(event) => {
				setActualSize(
					Math.max(
						event.nativeEvent.layout.height,
						event.nativeEvent.layout.width,
					),
				);
			}}
			testID={testID}
		>
			<Pressable
				onPress={onPress}
				style={{ width: actualSize, height: actualSize }}
				className="absolute z-10 rounded-full bg-transparent"
			/>
			{imageElement && image ? (
				<AvatarRaw.Image source={{ uri: image.url }} asChild>
					{dimmed ? <Grayscale>{imageElement}</Grayscale> : imageElement}
				</AvatarRaw.Image>
			) : null}
			<AvatarRaw.Fallback className={cn("rounded-none", dimmed && "grayscale")}>
				{/* oxlint-disable-next-line typescript/strict-boolean-expressions */}
				{fallback || (
					<BeamAvatar
						components={avatarComponents}
						name={hashId || "unknown"}
						dimmed={dimmed}
					/>
				)}
			</AvatarRaw.Fallback>
		</AvatarRaw>
	);
};

export const AvatarGroup: React.FC<GroupProps> = ({
	children,
	max = 5,
	size,
}) => {
	// There are no other options to figure that out
	// oxlint-disable-next-line react/no-react-children
	const childrenCount = React.Children.count(children);
	const sizeMemo = React.useMemo(() => ({ size }), [size]);
	return (
		<View className="ml-xs flex flex-row">
			<AvatarGroupProvider value={sizeMemo}>
				{/* oxlint-disable-next-line react/no-react-children */}
				{React.Children.map(children, (child, index) =>
					index >= max ? null : child,
				)}
				{childrenCount > max ? (
					<Avatar
						fallback={
							<View>
								{/* oxlint-disable-next-line react/jsx-no-literals */}
								<Text>+{childrenCount - max}</Text>
							</View>
						}
					/>
				) : null}
			</AvatarGroupProvider>
		</View>
	);
};
