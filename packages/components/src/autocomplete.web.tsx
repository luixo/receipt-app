import React from "react";

import {
	ComboBox,
	Description,
	Header,
	InputGroup,
	Label,
	ListBox,
	ListBoxLoadMoreItem,
} from "@heroui/react";
import { ButtonContext } from "react-aria-components/Button";
import { ComboBoxStateContext } from "react-aria-components/ComboBox";

import { ClearInputButton } from "~components/input.web";
import type { ViewReactNode } from "~components/view";

export type Props = {
	inputValue?: string;
	onInputChange?: (value: string) => void;
	placeholder?: string;
	isDisabled?: boolean;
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
	scroll?: {
		loadMore: () => void;
		hasMore: boolean;
		isDisabled?: boolean;
	};
	variant?: React.ComponentProps<typeof ComboBox>["variant"];
};

const ClearSelection = () => {
	const state = React.use(ComboBoxStateContext);
	return state?.inputValue ? (
		<ClearInputButton onPress={() => state.setInputValue("")} />
	) : null;
};

export const Autocomplete: React.FC<Props> = ({
	children,
	emptyContent,
	isClearable,
	onSelectionChange,
	scroll,
	selectedKey,
	inputValue,
	onInputChange,
	isDisabled,
	label,
	placeholder,
	endContent,
	variant,
}) => (
	<ComboBox
		// Callers already filter the sections; keep the same collection while typing.
		items={children}
		allowsCustomValue={selectedKey === null}
		value={selectedKey}
		onChange={(nextSelection) =>
			onSelectionChange(
				nextSelection === null ? null : nextSelection.toString(),
			)
		}
		inputValue={inputValue}
		onInputChange={(nextValue) => {
			if (
				nextValue === "" &&
				selectedKey !== null &&
				inputValue !== undefined
			) {
				onSelectionChange(null);
			}
			onInputChange?.(nextValue);
		}}
		isDisabled={isDisabled}
		variant={variant}
	>
		{label ? <Label>{label}</Label> : null}
		<InputGroup variant={variant}>
			<InputGroup.Input placeholder={placeholder} />
			<InputGroup.Suffix className="gap-xs">
				<ButtonContext value={null}>{endContent}</ButtonContext>
				<ComboBox.Trigger className="static size-8 translate-0 p-0" />
				{isClearable && !isDisabled ? <ClearSelection /> : null}
			</InputGroup.Suffix>
		</InputGroup>
		<Description aria-live="polite" className="empty:hidden">
			{inputValue && children.every(({ items }) => items.length === 0)
				? emptyContent
				: null}
		</Description>
		<ComboBox.Popover data-testid="autocomplete-popover">
			<ListBox className="max-h-64">
				{children.map(({ items, key, title }) => (
					<ListBox.Section key={key} id={key}>
						{title ? <Header>{title}</Header> : null}
						{items.map(
							({ key: itemKey, className, textValue, children: content }) => (
								<ListBox.Item
									key={itemKey}
									id={itemKey}
									textValue={textValue}
									className={className}
								>
									{content ?? textValue}
									<ListBox.ItemIndicator />
								</ListBox.Item>
							),
						)}
					</ListBox.Section>
				))}
				{scroll?.hasMore && !scroll.isDisabled ? (
					<ListBoxLoadMoreItem onLoadMore={scroll.loadMore} scrollOffset={0} />
				) : null}
			</ListBox>
		</ComboBox.Popover>
	</ComboBox>
);
