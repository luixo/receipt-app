import type React from "react";

import { Text } from "~components/text";

export type Props = {
	children: string;
};

export const HighlightedText: React.FC<Props> = ({ children }) => (
	<mark>
		<Text>{children}</Text>
	</mark>
);
