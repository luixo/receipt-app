import type React from "react";

import { PaginationItemType, Pagination as PaginationRaw } from "@heroui/react";
import { useTranslation } from "react-i18next";

export type Props = {
	className?: string;
	isDisabled?: boolean;
	total: number;
	page: number;
	siblings?: number;
	boundaries?: number;
	showControls?: boolean;
	dotsJump?: number;
	loop?: boolean;
	onChange?: (page: number) => void;
};

export const Pagination: React.FC<Props> = (props) => {
	const { t } = useTranslation("default");
	return (
		<PaginationRaw
			color="primary"
			variant="bordered"
			size="lg"
			getItemAriaLabel={(item) => {
				switch (item) {
					case PaginationItemType.PREV:
						return t("components.pagination.previous");
					case PaginationItemType.NEXT:
						return t("components.pagination.next");
					case PaginationItemType.DOTS:
						return t("components.pagination.skip");
					default:
						return String(item);
				}
			}}
			{...props}
		/>
	);
};
