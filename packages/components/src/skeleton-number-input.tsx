import type React from "react";

import { NumberInput } from "~components/number-input";
import { SkeletonText } from "~components/skeleton-text";

export const SkeletonNumberInput: React.FC<
	Partial<React.ComponentProps<typeof NumberInput>>
> = ({ startContent, ...props }) => (
	<NumberInput
		{...props}
		isDisabled
		isReadOnly
		fractionDigits={0}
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
