import React from "react";

import { Calendar, DateField, DatePicker, Description } from "@heroui/react";
import { CalendarDate } from "@internationalized/date";
import { I18nProvider } from "react-aria-components";
import type { CalendarMonthPickerAria } from "react-aria-components/Calendar";
import {
	CalendarMonthPicker,
	CalendarYearPicker,
} from "react-aria-components/Calendar";
import { useTranslation } from "react-i18next";

import { useRegionalFormats } from "~app/hooks/use-locale";
import type { Props as InputProps } from "~components/input.base";
import { useMutationErrors } from "~components/input.base";

const renderPicker = ({
	items,
	value,
	onChange,
	"aria-label": label,
}: CalendarMonthPickerAria) => (
	<select
		aria-label={label}
		value={value}
		onChange={(event) => onChange(Number(event.currentTarget.value))}
		className="cursor-pointer rounded-md bg-overlay py-inset-2xs text-sm font-medium text-overlay-foreground"
	>
		{items.map(({ id, formatted }) => (
			<option key={id} value={id}>
				{formatted}
			</option>
		))}
	</select>
);

const weekdays = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export type Props = {
	value: Temporal.PlainDate | undefined;
	onValueChange: (date: Temporal.PlainDate) => void;
} & Pick<
	InputProps,
	"label" | "mutation" | "isDisabled" | "className" | "name" | "variant"
>;

export const DateInput: React.FC<Props> = ({
	value,
	onValueChange,
	label,
	variant,
	className,
	name,
	...props
}) => {
	const { t } = useTranslation("default");
	const { locale, firstWeekday } = useRegionalFormats();
	const dateLabel = label || t("components.dateInput.label");
	const { isDisabled, description, messageClassName } =
		useMutationErrors(props);
	const [isOpen, setIsOpen] = React.useState(false);
	const selected = value
		? new CalendarDate(value.year, value.month, value.day)
		: null;
	// Editing a segment can emit a date per digit. Only save once the field loses focus.
	const [draft, setDraft] = React.useState<CalendarDate | null>();
	const commit = (date: CalendarDate | null | undefined) => {
		setDraft(undefined);
		if (date && !isDisabled) {
			onValueChange(Temporal.PlainDate.from(date.toString()));
		}
	};
	return (
		<I18nProvider locale={locale}>
			<DatePicker<CalendarDate>
				aria-label={dateLabel}
				name={name}
				className={className}
				isDisabled={isDisabled}
				value={draft === undefined ? selected : draft}
				onOpenChange={setIsOpen}
				onChange={isOpen ? commit : setDraft}
				onBlur={() => commit(draft)}
			>
				<DateField.Group variant={variant} fullWidth>
					<DateField.Input>
						{(segment) => (
							<DateField.Segment
								segment={segment}
								className={
									segment.isEditable
										? "flex min-h-icon min-w-icon items-center justify-center"
										: undefined
								}
							/>
						)}
					</DateField.Input>
					<DateField.Suffix>
						<DatePicker.Trigger>
							<DatePicker.TriggerIndicator />
						</DatePicker.Trigger>
					</DateField.Suffix>
				</DateField.Group>
				{description ? (
					<Description className={messageClassName}>{description}</Description>
				) : null}
				<DatePicker.Popover aria-label={dateLabel}>
					<Calendar
						aria-label={dateLabel}
						firstDayOfWeek={
							firstWeekday ? weekdays[firstWeekday - 1] : undefined
						}
					>
						<Calendar.Header className="gap-xs">
							<Calendar.NavButton slot="previous" />
							<CalendarMonthPicker format="long">
								{renderPicker}
							</CalendarMonthPicker>
							<CalendarYearPicker visibleYears={200}>
								{renderPicker}
							</CalendarYearPicker>
							<Calendar.NavButton slot="next" />
						</Calendar.Header>
						<Calendar.Grid>
							<Calendar.GridHeader>
								{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
							</Calendar.GridHeader>
							<Calendar.GridBody>
								{(date) => <Calendar.Cell date={date} />}
							</Calendar.GridBody>
						</Calendar.Grid>
					</Calendar>
				</DatePicker.Popover>
			</DatePicker>
		</I18nProvider>
	);
};
