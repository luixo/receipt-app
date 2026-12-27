import type React from "react";

import { useTranslation } from "react-i18next";

import { useShowResolvedDebts } from "~app/hooks/use-show-resolved-debts";
import { Icon } from "~components/icons";
import { Switch } from "~components/switch";

export const ShowResolvedDebtsOption: React.FC<
	React.ComponentProps<typeof Switch>
> = (props) => {
	const { t } = useTranslation("settings");
	const [showResolvedDebts, setShowResolvedDebts] = useShowResolvedDebts();
	return (
		<Switch
			testID="show-resolved-debts-switch"
			aria-label={t("showResolvedDebts.header")}
			isSelected={showResolvedDebts}
			onValueChange={setShowResolvedDebts}
			thumbIcon={<Icon name="check" />}
			{...props}
		/>
	);
};
