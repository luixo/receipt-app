import type React from "react";

import { useTranslation } from "react-i18next";

import { Icon } from "~components/icons";
import { SkeletonInput } from "~components/skeleton-input";
import { cn } from "~components/utils";

export const SkeletonDateInput: React.FC<
	Pick<
		React.ComponentProps<typeof SkeletonInput>,
		"label" | "className" | "inputClassName"
	>
> = ({ label, inputClassName, ...props }) => {
	const { t } = useTranslation("default");
	return (
		<SkeletonInput
			sample="02 / 29 / 2024"
			inputClassName={cn("web:text-sm", inputClassName)}
			aria-label={label || t("components.dateInput.label")}
			endContent={<Icon name="calendar" className="size-icon-sm text-muted" />}
			{...props}
		/>
	);
};
