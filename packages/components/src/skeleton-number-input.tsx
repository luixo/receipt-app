import type React from "react";

import { NumberInput } from "~components/number-input";
import type { Props as NumberInputProps } from "~components/number-input";
import { SkeletonText } from "~components/skeleton-text";
import { cn } from "~components/utils";

export const SkeletonNumberInput: React.FC<
	Partial<Extract<NumberInputProps, { valueType?: "number" }>> & {
		sample?: React.ComponentProps<typeof SkeletonText>["sample"];
	}
> = ({ startContent, sample = "42.50", ...props }) => (
	<NumberInput
		{...props}
		isDisabled
		isReadOnly
		fractionDigits={0}
		startContentClassName={cn(
			startContent === undefined && "min-w-0 shrink",
			props.startContentClassName,
		)}
		startContent={
			startContent === undefined ? (
				<SkeletonText sample={sample} variant="body-sm" />
			) : (
				startContent
			)
		}
	/>
);
