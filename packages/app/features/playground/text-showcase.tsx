import { useLocale } from "~app/hooks/use-locale";
import { formatCurrency } from "~app/utils/currency";
import { HighlightedText } from "~components/highlighted-text";
import { Text } from "~components/text";
import { View } from "~components/view";

import { Group, Section } from "./showcase-section";

const TextExample = () => (
	<Section title="Typography">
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
	</Section>
);

const HighlightedTextShowcase = () => (
	<Section title="HighlightedText">
		<HighlightedText>Highlighted example</HighlightedText>
	</Section>
);

const receiptName =
	"Dinner with friends at the waterfront restaurant after the concert";

const TextLayoutShowcase = () => {
	const locale = useLocale();
	return (
		<Section title="Wrapping and truncation">
			<View className="max-w-sm gap-3">
				<Text>{receiptName}</Text>
				<Text className="truncate">{receiptName}</Text>
				<View className="flex-row items-center justify-between gap-2">
					<Text className="min-w-0 truncate">{receiptName}</Text>
					<Text className="shrink-0 font-semibold tabular-nums">
						{formatCurrency(locale, "USD", 123_456_789.99)}
					</Text>
				</View>
			</View>
		</Section>
	);
};

export const TextShowcase = () => (
	<Group title="Text">
		<TextExample />
		<HighlightedTextShowcase />
		<TextLayoutShowcase />
	</Group>
);
