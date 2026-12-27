import React from "react";

import type { PopoverTriggerRef } from "heroui-native/popover";
import { Popover } from "heroui-native/popover";

import type { Props } from "~components/autocomplete";
import { Icon } from "~components/icons";
import { Input } from "~components/input";
import { ScrollView } from "~components/scroll-view";
import { Text } from "~components/text";
import { TextClassContext } from "~components/text.native";
import { cn } from "~components/utils";
import { View } from "~components/view";

export const Autocomplete: React.FC<Props> = ({
	inputValue,
	onInputChange,
	label,
	placeholder,
	selectedKey,
	onSelectionChange,
	endContent,
	isDisabled,
	emptyContent,
	isClearable,
	variant,
	children,
	scroll,
}) => {
	const popoverRef = React.useRef<PopoverTriggerRef>(null);
	const onScroll: NonNullable<
		React.ComponentProps<typeof ScrollView>["onScroll"]
	> = (event) => {
		if (!scroll) {
			return;
		}
		const { nativeEvent } = event;
		if (
			nativeEvent.layoutMeasurement.height + nativeEvent.contentOffset.y >=
				nativeEvent.contentSize.height &&
			scroll.hasMore &&
			!scroll.isDisabled
		) {
			scroll.loadMore();
		}
	};
	const textContext = React.use(TextClassContext);
	const emptyMessage = <Text>{emptyContent}</Text>;
	return (
		<Popover>
			<Popover.Trigger ref={popoverRef}>
				<Input
					isDisabled={isDisabled}
					value={inputValue}
					onValueChange={(nextValue) => {
						onInputChange?.(nextValue);
						popoverRef.current?.open();
					}}
					label={label}
					placeholder={placeholder}
					endContent={endContent}
					isClearable={isClearable}
					variant={variant}
					onPress={() => popoverRef.current?.open()}
					onFocus={() => popoverRef.current?.open()}
					onBlur={() => popoverRef.current?.close()}
				/>
			</Popover.Trigger>
			<Popover.Portal forceMount>
				<TextClassContext value={textContext}>
					<Popover.Overlay />
					<Popover.Content
						presentation="popover"
						className="w-full gap-2xs p-inset-xs"
						width="trigger"
					>
						<ScrollView className="max-h-50" onScroll={onScroll}>
							{children.length === 0
								? emptyMessage
								: children.map(({ key, title, items }) => (
										<View key={key} className="flex-1 flex-col gap-2xs">
											{title ? (
												<Text variant="body-xs" className="text-muted">
													{title}
												</Text>
											) : null}
											{items.map(
												({
													key: itemKey,
													className: itemClassName,
													textValue,
													children: itemChildren,
												}) => (
													<View
														key={itemKey}
														className={cn(
															"flex-1 flex-row items-center justify-between p-inset-2xs",
															itemClassName,
														)}
														onPress={() =>
															onSelectionChange(
																selectedKey === textValue ? null : textValue,
															)
														}
													>
														{itemChildren}
														{selectedKey === textValue ? (
															<Icon name="check" className="size-icon-sm" />
														) : null}
													</View>
												),
											)}
										</View>
									))}
						</ScrollView>
					</Popover.Content>
				</TextClassContext>
			</Popover.Portal>
		</Popover>
	);
};
