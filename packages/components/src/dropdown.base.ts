import type React from "react";

type Action = React.PropsWithChildren<{
	key: string;
	textValue?: string;
	className?: string;
	onPress?: () => void;
}>;

type RadioGroup = {
	key: string;
	label: string;
	selectedKey: string;
	options: { key: string; label: string; onPress: () => void }[];
};

export type Props = React.PropsWithChildren<{
	items: (Action | RadioGroup)[];
	testID?: string;
}>;
