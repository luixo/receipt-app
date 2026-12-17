import {
	AutocompleteItem,
	Autocomplete as AutocompleteRaw,
	AutocompleteSection,
} from "@heroui/autocomplete";
import { useInfiniteScroll } from "@heroui/use-infinite-scroll";
import { useTranslation } from "react-i18next";

import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { fieldVariants } from "~components/input.web";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view.web";

export type Props = Pick<
	React.ComponentProps<typeof AutocompleteRaw>,
	"inputValue" | "onInputChange" | "placeholder" | "isDisabled"
> & {
	children: {
		key: string;
		title?: string;
		items: {
			key: string;
			className?: string;
			textValue: string;
			children?: ViewReactNode;
		}[];
	}[];
	label?: string;
	endContent?: ViewReactNode;
	selectedKey: string | null;
	onSelectionChange: (nextKey: string | null) => void;
	emptyContent: string;
	isClearable?: boolean;
	variant?: keyof typeof fieldVariants;
	scroll?: {
		loadMore: () => void;
		hasMore: boolean;
		isDisabled?: boolean;
	};
};
export const Autocomplete: React.FC<Props> = ({
	children,
	emptyContent,
	variant = "secondary",
	endContent,
	onSelectionChange,
	scroll,
	...rest
}) => {
	const { t } = useTranslation("default");
	const [, scrollRef] = useInfiniteScroll(
		scroll
			? {
					hasMore: scroll.hasMore,
					isEnabled: !scroll.isDisabled,
					onLoadMore: scroll.loadMore,
					shouldUseLoader: false,
				}
			: {},
	);
	return (
		<AutocompleteRaw
			labelPlacement="outside"
			variant={fieldVariants[variant]}
			listboxProps={{
				classNames: { list: "m-0" },
				emptyContent,
			}}
			items={[]}
			onSelectionChange={(nextSelection) =>
				onSelectionChange(
					nextSelection === null ? null : nextSelection.toString(),
				)
			}
			scrollRef={scrollRef}
			{...rest}
			endContent={
				endContent && rest.isClearable && rest.inputValue ? (
					<>
						{endContent}
						<Button
							isIconOnly
							size="sm"
							variant="ghost"
							aria-label={t("components.clearInput")}
							isDisabled={rest.isDisabled}
							onPress={() => {
								onSelectionChange(null);
								rest.onInputChange?.("");
							}}
						>
							<Icon name="close" className="size-4" />
						</Button>
					</>
				) : (
					endContent
				)
			}
		>
			{children.map(({ items, key, ...section }) => (
				<AutocompleteSection key={key} {...section}>
					{items.map(({ key: itemKey, className, ...item }) => (
						<AutocompleteItem
							key={itemKey}
							{...item}
							classNames={{ title: "flex" }}
							className={cn("p-1", className)}
						/>
					))}
				</AutocompleteSection>
			))}
		</AutocompleteRaw>
	);
};
