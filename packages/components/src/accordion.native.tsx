import { Accordion as AccordionRaw } from "heroui-native/accordion";
import { PressableFeedback } from "heroui-native/pressable-feedback";

import type { ItemProps, Props } from "~components/accordion";
import { View } from "~components/view";

export const Accordion = ({ children }: Props) => (
	<AccordionRaw>{children}</AccordionRaw>
);

export const AccordionItem = ({
	textValue,
	title,
	children,
	endContent,
}: ItemProps) => (
	<AccordionRaw.Item value={textValue}>
		<View className="flex-row items-center">
			<AccordionRaw.Trigger asChild>
				<PressableFeedback className="flex-1">
					{title}
					<AccordionRaw.Indicator />
				</PressableFeedback>
			</AccordionRaw.Trigger>
			{endContent}
		</View>
		<AccordionRaw.Content>{children}</AccordionRaw.Content>
	</AccordionRaw.Item>
);
