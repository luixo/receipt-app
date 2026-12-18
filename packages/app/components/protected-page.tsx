import React from "react";

import { useTranslation } from "react-i18next";

import { Page, useProtectedMenu } from "~app/components/page";

type Props = {
	children: React.ReactNode;
} & Omit<React.ComponentProps<typeof Page>, "elements">;

export const ProtectedPage: React.FC<Props> = ({ children, ...props }) => {
	const { t } = useTranslation("default");
	const menu = useProtectedMenu();
	return (
		<Page
			elements={React.useMemo(
				() => [
					{
						iconName: "receipt",
						pathname: "/receipts",
						text: t("navigation.receipts"),
					},
					{
						iconName: "debts",
						text: t("navigation.debts"),
						pathname: "/debts",
						...menu.debts,
					},
					{
						iconName: "users",
						text: t("navigation.peers"),
						pathname: "/peers",
						...menu.peers,
					},
					{
						iconName: "user",
						text: t("navigation.user"),
						pathname: "/user",
					},
					{
						iconName: "settings",
						text: t("navigation.settings"),
						pathname: "/settings",
					},
					{
						iconName: "admin",
						pathname: "/admin",
						text: t("navigation.admin"),
						...menu.admin,
					},
				],
				[t, menu],
			)}
			{...props}
		>
			{children}
		</Page>
	);
};
