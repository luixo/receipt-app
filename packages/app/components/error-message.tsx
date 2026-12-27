import type React from "react";

import { useTranslation } from "react-i18next";

import { Alert } from "~components/alert";
import { Button } from "~components/button";

type Props = {
	title?: string;
	message: string;
	stack?: string;
	button?: {
		text: string;
		onPress: () => void;
	};
};

export const ErrorMessage: React.FC<Props> = ({
	title,
	message,
	stack,
	button,
}) => {
	const { t } = useTranslation("default");
	return (
		<Alert
			testID="error-message"
			status="danger"
			className="whitespace-pre-wrap"
			title={title || t("components.errorMessage.error")}
			description={stack ? `${message}\n${stack}` : message}
		>
			{button ? <Button onPress={button.onPress}>{button.text}</Button> : null}
		</Alert>
	);
};
