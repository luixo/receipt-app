import React from "react";

export type Props<T extends string> = {
	tabs: T[];
	children: (tab: T) => React.ReactNode;
	getTitle?: (tab: T) => string;
};
