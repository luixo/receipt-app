import React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { DebtsGroupSkeleton } from "~app/components/app/debts-group";
import { LoadablePeer } from "~app/components/app/loadable-peer";
import { PageHeader } from "~app/components/page-header";
import { PeerDebtsGroup } from "~app/components/peer-debts-group";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { Peer } from "~app/features/peer/peer";
import { ShowResolvedDebtsOption } from "~app/features/settings/show-resolved-debts-option";
import { getPathHooks, useNavigate } from "~app/hooks/navigation";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import { useDefaultLimit } from "~app/hooks/use-default-limit";
import { useTRPC } from "~app/utils/trpc";
import { BackLink } from "~components/back-link";
import { Button } from "~components/button";
import { Icon } from "~components/icons";
import { ButtonLink } from "~components/link";
import { Modal } from "~components/modal";
import { Text } from "~components/text";
import { View } from "~components/view";
import type { PeerId } from "~db/ids";

import { PeerDebtsList } from "./peer-debts-list";

type HeaderProps = {
	peerId: PeerId;
};

const Header: React.FC<HeaderProps> = ({ peerId }) => {
	const { t } = useTranslation("debts");
	const navigate = useNavigate();
	const [editModalOpen, { setTrue: openEditModal, setFalse: closeEditModal }] =
		useBooleanState();
	const onPeerRemove = React.useCallback(() => {
		navigate({ to: "/debts", replace: true });
	}, [navigate]);
	return (
		<>
			<PageHeader
				startContent={<BackLink to="/debts" />}
				aside={
					<View className="flex flex-row gap-xs">
						<Button
							isIconOnly
							variant="secondary"
							onPress={openEditModal}
							aria-label="Edit peer"
						>
							<Icon name="pencil" className="size-icon" />
						</Button>
						<ButtonLink
							to="/debts/transfer"
							search={{ from: peerId }}
							title={t("peer.buttons.transfer")}
							variant="outline"
							isIconOnly
						>
							<Icon name="transfer" className="size-icon" />
						</ButtonLink>
						<ButtonLink
							to="/debts/add"
							search={{ peerId }}
							title={t("peer.buttons.add")}
							variant="outline"
							isIconOnly
						>
							<Icon name="add" className="size-icon" />
						</ButtonLink>
					</View>
				}
				endContent={<LoadablePeer id={peerId} />}
			/>

			<Modal
				isOpen={editModalOpen}
				onOpenChange={closeEditModal}
				header={<Text className="text-xl">{t("peer.modal.editTitle")}</Text>}
				bodyClassName="flex flex-col gap-md py-inset-lg"
				label={t("peer.modal.editTitle")}
			>
				<Peer id={peerId} onRemove={onPeerRemove} />
			</Modal>
		</>
	);
};

const PeerDebtsGroupWithButtons = suspendedFallback<{
	peerId: PeerId;
}>(
	({ peerId }) => {
		const trpc = useTRPC();
		const { data: debts } = useSuspenseQuery(
			trpc.debts.getAllPeer.queryOptions({ peerId }),
		);
		const nonResolvedDebts = debts.items.filter(
			(element) => element.sum !== 0n,
		);
		const hasResolvedDebts = nonResolvedDebts.length < debts.items.length;
		return (
			<View className="flex-row items-center justify-center gap-md">
				{hasResolvedDebts ? <View className="flex-1" /> : null}
				<PeerDebtsGroup peerId={peerId} />
				{nonResolvedDebts.length === 0 ? null : (
					<ButtonLink
						to="/debts/peer/$id/exchange"
						params={{ id: peerId }}
						variant="outline"
						isIconOnly
					>
						<Icon name="exchange" />
					</ButtonLink>
				)}
				{hasResolvedDebts ? (
					<View className="min-w-12 flex-1 items-end web:min-w-min">
						<ShowResolvedDebtsOption />
					</View>
				) : null}
			</View>
		);
	},
	<View className="flex-row items-center justify-center">
		<DebtsGroupSkeleton amount={3} />
	</View>,
);

const { useParams, useQueryState, useDefaultedQueryState } = getPathHooks(
	"/_protected/debts/peer/$id/",
);

export const PeerDebtsScreen = () => {
	const { id: peerId } = useParams();
	const limitState = useDefaultedQueryState("limit", useDefaultLimit());
	const offsetState = useQueryState("offset");
	return (
		<>
			<Header peerId={peerId} />
			<PeerDebtsGroupWithButtons peerId={peerId} />
			<PeerDebtsList
				peerId={peerId}
				limitState={limitState}
				offsetState={offsetState}
			/>
		</>
	);
};
