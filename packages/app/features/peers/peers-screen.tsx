import { useTranslation } from "react-i18next";

import { ConnectionIntentionsBadge } from "~app/components/amount-badge";
import { PageHeader } from "~app/components/page-header";
import { EmailVerificationCard } from "~app/features/email-verification/email-verification-card";
import { getPathHooks } from "~app/hooks/navigation";
import { useDefaultLimit } from "~app/hooks/use-default-limit";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";

import { Peers } from "./peers";

const { useQueryState, useDefaultedQueryState } =
	getPathHooks("/_protected/peers/");

export const PeersScreen = () => {
	const limitState = useDefaultedQueryState("limit", useDefaultLimit());
	const offsetState = useQueryState("offset");
	const { t } = useTranslation("peers");
	return (
		<>
			<PageHeader
				startContent={<Icon name="users" className="size-icon-xl" />}
				aside={
					<>
						<ButtonLink
							to="/peers/add"
							title={t("list.addPeer.button")}
							variant="outline"
							isIconOnly
						>
							<Icon name="add" className="size-icon" />
						</ButtonLink>
						<ConnectionIntentionsBadge>
							<ButtonLink
								key="connections"
								to="/peers/connections"
								title={t("list.connections.title")}
								variant="outline"
								isIconOnly
							>
								<Icon name="link" className="size-icon" />
							</ButtonLink>
						</ConnectionIntentionsBadge>
					</>
				}
			>
				{t("list.header")}
			</PageHeader>
			<EmailVerificationCard />
			<Peers limitState={limitState} offsetState={offsetState} />
		</>
	);
};
