import { useTranslation } from "react-i18next";

import { PageHeader } from "~app/components/page-header";
import { EmailVerificationCard } from "~app/features/email-verification/email-verification-card";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";

import { Receipts } from "./receipts";

export const ReceiptsScreen = () => {
	const { t } = useTranslation("receipts");
	return (
		<>
			<PageHeader
				startContent={<Icon name="receipt" className="size-icon-xl" />}
				aside={
					<ButtonLink
						to="/receipts/add"
						title={t("list.addButton")}
						variant="outline"
						isIconOnly
					>
						<Icon name="add" className="size-icon" />
					</ButtonLink>
				}
			>
				{t("list.header")}
			</PageHeader>
			<EmailVerificationCard />
			<Receipts />
		</>
	);
};
