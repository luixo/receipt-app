import type React from "react";

import { useTranslation } from "react-i18next";

import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useParticipantsWithDebts } from "~app/hooks/use-participants";
import type { Receipt } from "~app/trpc-types";
import { isDebtInSyncWithReceipt } from "~app/utils/debts";
import { Icon } from "~components/icons";
import { Skeleton } from "~components/skeleton";
import { cn } from "~components/utils";
import { View } from "~components/view";

export const skeletonReceiptPreviewSyncIcon = (
	<Skeleton className="size-icon rounded-sm" />
);

const statusColors = {
	synced: "text-success",
	unsynced: "text-warning",
	desynced: "text-danger",
} as const;

const SyncStatus: React.FC<{ type: keyof typeof statusColors }> = ({
	type,
}) => {
	const { t } = useTranslation("receipts");
	return (
		// oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Label the inline icon on both platforms.
		<View role="img" aria-label={t(`receipt.syncStatus.${type}`)}>
			<Icon
				name={type === "synced" ? "sync" : "unsync"}
				className={cn("size-icon", statusColors[type])}
			/>
		</View>
	);
};

type Props = {
	receipt: Receipt;
};

export const ReceiptPreviewSyncIcon: React.FC<Props> = suspendedFallback(
	({ receipt }) => {
		const { participantsWithDebts, syncableParticipants } =
			useParticipantsWithDebts(receipt);
		if (receipt.items.length === 0 || participantsWithDebts.length === 0) {
			return null;
		}
		const hasNonDistributedItems = receipt.items.some(
			(item) => item.consumers.length === 0,
		);
		if (hasNonDistributedItems) {
			return <SyncStatus type="unsynced" />;
		}
		if (receipt.selfPeerId === receipt.ownerPeerId) {
			const syncedParticipants = syncableParticipants.filter((participant) =>
				participant.currentDebt?.our
					? isDebtInSyncWithReceipt(
							{ ...receipt, participantSum: participant.balance },
							participant.currentDebt.our,
						)
					: false,
			);
			if (syncableParticipants.length === syncedParticipants.length) {
				return <SyncStatus type="synced" />;
			}
			return <SyncStatus type="unsynced" />;
		}
		const selfParticipant = participantsWithDebts.find(
			(participant) => participant.peerId === receipt.selfPeerId,
		);
		if (!selfParticipant) {
			throw new Error(
				`Expected to have yourself as self participant with foreign receipt.`,
			);
		}
		if (!syncableParticipants.includes(selfParticipant)) {
			return null;
		}
		if (!selfParticipant.currentDebt?.our) {
			return <SyncStatus type="unsynced" />;
		}

		if (
			!isDebtInSyncWithReceipt(
				{ ...receipt, participantSum: -selfParticipant.balance },
				selfParticipant.currentDebt.our,
			)
		) {
			return <SyncStatus type="desynced" />;
		}
		return <SyncStatus type="synced" />;
	},
	skeletonReceiptPreviewSyncIcon,
);
