import React from "react";

import { AppVersion } from "~app/components/app-version";
import { useLocale } from "~app/hooks/use-locale";
import { formatCurrency } from "~app/utils/currency";
import { ColorSwatch } from "~components/color-swatch";
import { HighlightedText } from "~components/highlighted-text";
import { Icon, iconNames } from "~components/icons";
import { Text } from "~components/text";
import { View } from "~components/view";

import type { Examples } from "./showcases";

const TextExample = () => (
	<>
		{(
			[
				"h1",
				"h2",
				"h3",
				"h4",
				"h5",
				"h6",
				"body",
				"body-sm",
				"body-xs",
				"code",
			] as const
		).map((variant) => (
			<Text key={variant} variant={variant}>
				Variant {variant}
			</Text>
		))}
	</>
);

const HighlightedTextExample = () => (
	<HighlightedText>Highlighted example</HighlightedText>
);

const receiptName =
	"Dinner with friends at the waterfront restaurant after the concert";

const TextLayoutExample = () => {
	const locale = useLocale();
	return (
		<View className="max-w-sm gap-sm">
			<Text>{receiptName}</Text>
			<Text className="truncate">{receiptName}</Text>
			<View className="flex-row items-center justify-between gap-xs">
				<Text className="min-w-0 truncate">{receiptName}</Text>
				<Text className="shrink-0 font-semibold tabular-nums">
					{formatCurrency(locale, "USD", 12_345_678_999n)}
				</Text>
			</View>
		</View>
	);
};

const colors = [
	["Default", "--default"],
	["Accent", "--accent"],
	["Surface secondary", "--surface-secondary"],
	["Success", "--success"],
	["Warning", "--warning"],
	["Danger", "--danger"],
	["Credit", "--color-credit"],
	["Debit", "--color-debit"],
] as const;

const ColorSwatchExample = () => (
	<View className="flex-row flex-wrap gap-md">
		{colors.map(([name, color]) => (
			<View key={name} className="basis-60 flex-row items-center gap-xs">
				<ColorSwatch color={color} colorName={`${name} background`} />
				<ColorSwatch
					color={`${color}-foreground`}
					colorName={`${name} foreground`}
				/>
				<Text>{name}</Text>
			</View>
		))}
	</View>
);

const IconExample = () => {
	const [selected, setSelected] = React.useState("none");
	return (
		<>
			<Text>Selected icon: {selected}</Text>
			<View className="flex-row flex-wrap gap-sm">
				{iconNames.toSorted().map((name) => (
					<View key={name} className="w-28 items-center gap-2xs">
						<Icon
							name={name}
							aria-label={name}
							className="size-icon-lg"
							onClick={() => setSelected(name)}
						/>
						<Text>{name}</Text>
					</View>
				))}
			</View>
		</>
	);
};

export const styles = {
	Typography: TextExample,
	"Wrapping and truncation": TextLayoutExample,
	"Highlighted text": HighlightedTextExample,
	"App version": AppVersion,
	"Background and foreground colors": ColorSwatchExample,
	"Available icons": IconExample,
} satisfies Examples<"Styles">;
