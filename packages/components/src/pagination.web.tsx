import type React from "react";

import { Pagination as PaginationRaw } from "@heroui/react";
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

const getPages = (
	page: number,
	total: number,
	siblings: number,
	boundaries: number,
) => {
	const pages = Array.from({ length: total }, (_, index) => index + 1).filter(
		(value) =>
			value <= boundaries ||
			value > total - boundaries ||
			Math.abs(value - page) <= siblings,
	);
	const range: (number | "dots")[] = [];
	for (const value of pages) {
		const previous = range.at(-1);
		if (typeof previous === "number" && value > previous + 1) {
			if (value === previous + 2) {
				range.push(previous + 1);
			} else {
				range.push("dots");
			}
		}
		range.push(value);
	}
	return range;
};

export const Pagination: React.FC<Props> = ({
	total,
	page,
	onChange,
	className,
	isDisabled,
	showControls = false,
	siblings = 1,
	boundaries = 1,
	dotsJump = 5,
	loop,
}) => {
	const { t } = useTranslation("default");
	const pages = getPages(page, total, siblings, boundaries);
	return (
		<PaginationRaw className={className}>
			<PaginationRaw.Content className="max-w-full flex-wrap justify-center">
				{showControls ? (
					<PaginationRaw.Item>
						<PaginationRaw.Previous
							aria-label={t("components.pagination.previous")}
							isDisabled={isDisabled || (!loop && page <= 1)}
							onPress={() => onChange?.(page <= 1 ? total : page - 1)}
						>
							<PaginationRaw.PreviousIcon />
						</PaginationRaw.Previous>
					</PaginationRaw.Item>
				) : null}
				{pages.map((item, index) => {
					if (item === "dots") {
						const target =
							index < pages.indexOf(page)
								? Math.max(1, page - dotsJump)
								: Math.min(total, page + dotsJump);
						return (
							<PaginationRaw.Item key={`dots-after-${pages[index - 1]}`}>
								<button
									type="button"
									aria-label={t("components.pagination.jump", { page: target })}
									disabled={isDisabled}
									onClick={() => onChange?.(target)}
								>
									<PaginationRaw.Ellipsis />
								</button>
							</PaginationRaw.Item>
						);
					}
					return (
						<PaginationRaw.Item key={item}>
							<PaginationRaw.Link
								isActive={item === page}
								isDisabled={isDisabled}
								onPress={() => onChange?.(item)}
							>
								{item}
							</PaginationRaw.Link>
						</PaginationRaw.Item>
					);
				})}
				{showControls ? (
					<PaginationRaw.Item>
						<PaginationRaw.Next
							aria-label={t("components.pagination.next")}
							isDisabled={isDisabled || (!loop && page >= total)}
							onPress={() => onChange?.(page >= total ? 1 : page + 1)}
						>
							<PaginationRaw.NextIcon />
						</PaginationRaw.Next>
					</PaginationRaw.Item>
				) : null}
			</PaginationRaw.Content>
		</PaginationRaw>
	);
};
