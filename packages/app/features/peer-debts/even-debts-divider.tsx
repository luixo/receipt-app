import type React from "react";

import { useTranslation } from "react-i18next";

import { useLocale } from "~app/hooks/use-locale";
import { getCurrencySymbol } from "~app/utils/currency";
import type { CurrencyCode } from "~app/utils/currency";
import { Icon } from "~components/icons";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import { View } from "~components/view";

type Props = {
	currencyCode: CurrencyCode;
} & React.ComponentProps<typeof View>;

export const EvenDebtsDivider: React.FC<Props> = ({
	currencyCode,
	className,
	...props
}) => {
	const { t } = useTranslation("debts");
	const locale = useLocale();
	return (
		<View
			className={cn(
				"flex flex-row items-center justify-center gap-xs",
				className,
			)}
			testID="even-debts-divider"
			{...props}
		>
			<Icon name="check" className="size-icon text-success" />
			<Text>
				{t("peer.even", { currency: getCurrencySymbol(locale, currencyCode) })}
			</Text>
		</View>
	);
};
