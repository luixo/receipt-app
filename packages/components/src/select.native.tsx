import * as React from "react";

import { Select as SelectRaw } from "heroui-native/select";

import { Button } from "~components/button";
import { Text } from "~components/text";
import { TextClassContext } from "~components/text.native";
import { cn } from "~components/utils";

import type { Props } from "./select";

const EMPTY_SELECTED_KEYS: never[] = [];
export const Select = <T extends object, K extends string>({
	placeholder,
	selectionMode,
	items,
	selectedKeys = EMPTY_SELECTED_KEYS,
	disabledKeys,
	renderValue,
	onSelectionChange,
	className,
	isDisabled,
	children,
	getKey,
	getTextValue: getTextValueRaw,
	disallowEmptySelection,
	variant,
}: Props<T, K>) => {
	const selectedMatches = items.filter((item) =>
		selectedKeys.includes(getKey(item)),
	);
	const getTextValue = (item: T) =>
		getTextValueRaw ? getTextValueRaw(item) : getKey(item);
	const renderedValue = renderValue(selectedMatches);
	const textContext = React.use(TextClassContext);
	return (
		<SelectRaw
			isDisabled={isDisabled}
			className={className}
			value={
				selectedMatches[0]
					? {
							value: getKey(selectedMatches[0]),
							label: getTextValue(selectedMatches[0]),
						}
					: undefined
			}
			onValueChange={(nextSelection) => {
				if (!nextSelection) {
					if (!disallowEmptySelection) {
						onSelectionChange([]);
					}
					return;
				}
				const nextValue = nextSelection.value as K;
				if (selectedKeys.includes(nextValue)) {
					if (!disallowEmptySelection || selectedKeys.length > 1) {
						onSelectionChange(selectedKeys.filter((key) => key !== nextValue));
					}
				} else {
					onSelectionChange(
						selectionMode === "multiple"
							? ([...selectedKeys, nextValue] as K[])
							: ([nextValue] as K[]),
					);
				}
			}}
		>
			<SelectRaw.Trigger variant="unstyled" asChild>
				<Button
					variant={variant}
					className="w-full max-w-40 justify-between"
					isDisabled={isDisabled}
				>
					{selectedMatches.length === 0 ? (
						<Text className="truncate opacity-50">{placeholder}</Text>
					) : typeof renderedValue === "string" ||
					  typeof renderedValue === "number" ? (
						<Text className="truncate">{renderedValue}</Text>
					) : (
						renderedValue
					)}
					<SelectRaw.TriggerIndicator />
				</Button>
			</SelectRaw.Trigger>
			<SelectRaw.Portal>
				<TextClassContext value={textContext}>
					<SelectRaw.Overlay />
					<SelectRaw.Content presentation="popover" className="p-inset-xs">
						{items.map((item) => {
							const key = getKey(item);
							const label = getTextValue(item);
							const resolvedChildren = children(item);
							const isItemDisabled = disabledKeys?.includes(key);
							return (
								<SelectRaw.Item
									disabled={isItemDisabled}
									key={key}
									value={key}
									label={label}
									className={cn(
										"min-w-40 p-inset-xs",
										isItemDisabled ? "opacity-50" : undefined,
									)}
								>
									{typeof resolvedChildren === "string" ||
									typeof resolvedChildren === "number" ? (
										<Text>{resolvedChildren}</Text>
									) : (
										resolvedChildren
									)}
									<SelectRaw.ItemIndicator
										forceMount={selectedKeys.includes(key) ? true : undefined}
									/>
								</SelectRaw.Item>
							);
						})}
					</SelectRaw.Content>
				</TextClassContext>
			</SelectRaw.Portal>
		</SelectRaw>
	);
};
