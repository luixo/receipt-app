import type React from "react";

import { ScrollView } from "~components/scroll-view";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";

export const PageWrapper: React.FC<{
	wrapper?: React.FC<React.PropsWithChildren>;
	children?: ViewReactNode;
}> = ({ wrapper: Wrapper, children }) => {
	const slot = (
		<View className="w-full max-w-screen-md gap-md web:mx-auto">
			{children}
		</View>
	);
	return (
		<ScrollView
			className="min-h-0 flex-1 p-inset-xs md:p-inset-md"
			testID="page-scroll"
		>
			{Wrapper ? <Wrapper>{slot}</Wrapper> : slot}
		</ScrollView>
	);
};
