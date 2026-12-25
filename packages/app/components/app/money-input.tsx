import React from "react";

import { useLocale } from "~app/hooks/use-locale";
import type { CurrencyCode } from "~app/utils/currency";
import { createMoneyInputFormatter } from "~app/utils/money-input";
import { Input } from "~components/input";
import { getErrorState } from "~components/utils";

type Props = React.ComponentProps<typeof Input> & {
	currencyCode?: CurrencyCode;
	signed?: boolean;
};

export const MoneyInput: React.FC<Props> = ({
	currencyCode,
	signed,
	value = "",
	fieldError,
	onValueChange,
	onBlur,
	...props
}) => {
	const locale = useLocale();
	const errorMessage =
		getErrorState({ fieldError }).errors.join("\n") || props.errorMessage;
	const [editing, setEditing] = React.useState(false);
	const formatter = React.useMemo(
		() => createMoneyInputFormatter(locale, currencyCode, signed),
		[locale, currencyCode, signed],
	);
	return (
		<Input
			{...props}
			isInvalid={props.isInvalid || Boolean(errorMessage)}
			errorMessage={errorMessage}
			inputMode="decimal"
			value={formatter.format(value, editing)}
			onBlur={() => {
				setEditing(false);
				onBlur?.();
			}}
			onValueChange={(text) => {
				setEditing(true);
				onValueChange?.(formatter.normalize(text));
			}}
		/>
	);
};
