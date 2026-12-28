import type React from "react";

import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

type Props = {
	children: ViewReactNode;
	sum: ViewReactNode;
	sync?: ViewReactNode;
};

export const ReceiptColumns: React.FC<Props> = ({ children, sum, sync }) => (
	<View className="flex-row items-center gap-xs">
		<View className="min-w-56 flex-1">{children}</View>
		<View className="w-40 shrink-0 items-end p-inset-xs">{sum}</View>
		<View className="min-h-icon w-icon-2xl shrink-0 items-center">{sync}</View>
	</View>
);
