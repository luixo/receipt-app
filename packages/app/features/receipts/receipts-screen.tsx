import type React from "react";

import { useTranslation } from "react-i18next";

import { PageHeader } from "~app/components/page-header";
import {
	ErrorComponent,
	suspendedFallback,
} from "~app/components/suspense-wrapper";
import { EmailVerificationCard } from "~app/features/email-verification/email-verification-card";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";

import { FilterButton } from "./filter-button";
import { receiptColumns } from "./receipt-preview";
import { Receipts, ReceiptsSkeleton } from "./receipts";
import type { ReceiptsTable } from "./use-receipts-table";
import { useReceiptsTable } from "./use-receipts-table";

const ReceiptsHeader: React.FC<{ table?: ReceiptsTable }> = ({ table }) => {
	const { t } = useTranslation("receipts");
	return (
		<>
			<PageHeader
				startContent={<Icon name="receipt" className="size-icon-xl" />}
				aside={
					<>
						<FilterButton table={table} />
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
		</>
	);
};

export const ReceiptsScreen = suspendedFallback(
	() => {
		const { table, isPending } = useReceiptsTable(receiptColumns);
		return (
			<>
				<ReceiptsHeader table={table} />
				<Receipts table={table} isPending={isPending} />
			</>
		);
	},
	<>
		<ReceiptsHeader />
		<ReceiptsSkeleton />
	</>,
	(props) => (
		<>
			<ReceiptsHeader />
			<ErrorComponent {...props} />
		</>
	),
);
