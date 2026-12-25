import type React from "react";

import { Accordion as AccordionRaw } from "@heroui/react";

import { InteractiveParentContext } from "~components/interactive-parent-context.web";

export type Props = {
	children?: React.ReactNode;
};

export const Accordion = (props: Props) => <AccordionRaw {...props} />;

export type ItemProps = {
	key: string;
	textValue: string;
	title: React.ReactNode;
	endContent?: React.JSX.Element | null;
	children: React.ReactNode;
};

export const AccordionItem = ({
	title,
	children,
	textValue,
	endContent,
}: ItemProps) => (
	<AccordionRaw.Item id={textValue} aria-label={textValue}>
		<div className="flex items-center">
			<AccordionRaw.Heading className="min-w-0 flex-1">
				<AccordionRaw.Trigger className="min-w-0 gap-xs">
					<InteractiveParentContext value>{title}</InteractiveParentContext>
					<AccordionRaw.Indicator />
				</AccordionRaw.Trigger>
			</AccordionRaw.Heading>
			{endContent}
		</div>
		<AccordionRaw.Panel>
			<AccordionRaw.Body>{children}</AccordionRaw.Body>
		</AccordionRaw.Panel>
	</AccordionRaw.Item>
);
