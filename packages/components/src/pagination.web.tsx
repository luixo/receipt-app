import type React from "react";

import { Pagination as PaginationRaw } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Props } from "./pagination.base";
import { getPaginationItems } from "./pagination.base";

export type { Props } from "./pagination.base";

export const Pagination: React.FC<Props> = (props) => {
	const { t } = useTranslation("default");
	return (
		<PaginationRaw className={props.className}>
			<PaginationRaw.Content className="max-w-full flex-wrap justify-center">
				{getPaginationItems(props).map(({ type, target, isDisabled }) => {
					const onPress = () => props.onChange?.(target);
					const control = { isDisabled, onPress };
					switch (type) {
						case "previous":
							return (
								<PaginationRaw.Item key={type}>
									<PaginationRaw.Previous
										{...control}
										aria-label={t("components.pagination.previous")}
									>
										<PaginationRaw.PreviousIcon />
									</PaginationRaw.Previous>
								</PaginationRaw.Item>
							);
						case "next":
							return (
								<PaginationRaw.Item key={type}>
									<PaginationRaw.Next
										{...control}
										aria-label={t("components.pagination.next")}
									>
										<PaginationRaw.NextIcon />
									</PaginationRaw.Next>
								</PaginationRaw.Item>
							);
						case "jump":
							return (
								<PaginationRaw.Item key={`jump-${target}`}>
									<button
										type="button"
										aria-label={t("components.pagination.jump", {
											page: target,
										})}
										disabled={isDisabled}
										onClick={onPress}
									>
										<PaginationRaw.Ellipsis />
									</button>
								</PaginationRaw.Item>
							);
						default:
							return (
								<PaginationRaw.Item key={target}>
									<PaginationRaw.Link
										{...control}
										isActive={target === props.page}
									>
										{target}
									</PaginationRaw.Link>
								</PaginationRaw.Item>
							);
					}
				})}
			</PaginationRaw.Content>
		</PaginationRaw>
	);
};
