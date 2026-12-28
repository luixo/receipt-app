import { useTranslation } from "react-i18next";

import { PageHeader } from "~app/components/page-header";
import { EmailVerificationCard } from "~app/features/email-verification/email-verification-card";
import { getPathHooks } from "~app/hooks/navigation";
import { useDefaultLimit } from "~app/hooks/use-default-limit";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";

import { FilterButton } from "./filter-button";
import { Receipts } from "./receipts";

const { useQueryState, useDefaultedQueryState } = getPathHooks(
	"/_protected/receipts/",
);

export const ReceiptsScreen = () => {
	const sortState = useQueryState("sort");
	const filtersState = useQueryState("filters", { offset: 0 });
	const limitState = useDefaultedQueryState("limit", useDefaultLimit());
	const offsetState = useQueryState("offset");
	const { t } = useTranslation("receipts");
	return (
		<>
			<PageHeader
				startContent={<Icon name="receipt" className="size-icon-xl" />}
				aside={
					<>
						<FilterButton filtersState={filtersState} sortState={sortState} />
						<ButtonLink
							to="/receipts/add"
							title={t("list.addButton")}
							variant="outline"
							isIconOnly
						>
							<Icon name="add" className="size-icon" />
						</ButtonLink>
					</>
				}
			>
				{t("list.header")}
			</PageHeader>
			<EmailVerificationCard />
			<Receipts
				filtersState={filtersState}
				sort={sortState[0]}
				limitState={limitState}
				offsetState={offsetState}
			/>
		</>
	);
};
