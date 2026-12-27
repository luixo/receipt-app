import type React from "react";

import { useTranslation } from "react-i18next";

import { AlertDialog } from "~components/alert-dialog";
import { Button } from "~components/button";
import { Text } from "~components/text";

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
		<AlertDialog
			testID="error-message"
			heading={title || t("components.errorMessage.error")}
			footer={
				button ? <Button onPress={button.onPress}>{button.text}</Button> : null
			}
		>
			<Text className="whitespace-pre-wrap">{message}</Text>
			{stack ? (
				<Text variant="body-sm" className="whitespace-pre-wrap">
					{stack}
				</Text>
			) : null}
		</AlertDialog>
	);
};
