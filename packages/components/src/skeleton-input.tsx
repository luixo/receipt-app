import type React from "react";

import { Input } from "~components/input";
import { SkeletonText } from "~components/skeleton-text";

export const SkeletonInput: React.FC<
	Pick<
		React.ComponentProps<typeof Input>,
		"multiline" | "startContent" | "label" | "endContent" | "className"
	>
> = ({ startContent, ...props }) => (
	<Input
		{...props}
		isDisabled
		isReadOnly
		startContentClassName={
			startContent === undefined ? "min-w-0 flex-1" : undefined
		}
		startContent={
			startContent === undefined ? (
				<SkeletonText className="flex-1" textClassName="text-sm" />
			) : (
				startContent
			)
		}
	/>
);
