import React from "react";

import { useTranslation } from "react-i18next";

import { useNavigate } from "~app/hooks/navigation";
import { Spinner } from "~components/spinner";
import { Text } from "~components/text";

export const HomeScreen = () => {
	const navigate = useNavigate();
	const { t } = useTranslation("default");
	React.useEffect(() => {
		navigate({ to: "/receipts", replace: true });
	}, [navigate]);
	return (
		<>
			<Text className="text-2xl">{t("misc.redirect")}</Text>
			<Spinner size="lg" />
		</>
	);
};
