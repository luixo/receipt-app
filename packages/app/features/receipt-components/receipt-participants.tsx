import React from "react";

import { Trans, useTranslation } from "react-i18next";

import { LoadablePeerAvatar } from "~app/components/app/loadable-peer-avatar";
import { PeersSuggest } from "~app/components/app/peers-suggest";
import { EmptyCard } from "~app/components/empty-card";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import type { ReceiptDebts } from "~app/trpc-types";
import { AvatarGroup } from "~components/avatar";
import { Button } from "~components/button";
import { Divider } from "~components/divider";
import { Icon } from "~components/icons";
import { Modal } from "~components/modal";
import { SkeletonAvatar } from "~components/skeleton-avatar";
import { Text } from "~components/text";
import { View } from "~components/view";
import type { PeerId } from "~db/ids";

import { useActionsHooksContext, useReceiptContext } from "./context";
import { useIsOwner } from "./hooks";
import { ReceiptParticipant } from "./receipt-participant";

const ReceiptParticipantsPreview: React.FC<{ switchModal: () => void }> = ({
	switchModal,
}) => {
	const { t } = useTranslation("receipts");
	const { participants, ownerPeerId, payers, receiptDisabled } =
		useReceiptContext();
	const isOwner = useIsOwner();
	if (participants.length === 0) {
		return (
			<Button onPress={switchModal} isDisabled={receiptDisabled}>
				{t("participants.addButton")}
			</Button>
		);
	}
	const payerParticipants = participants.filter(({ peerId }) =>
		payers.some((payer) => payer.peerId === peerId),
	);
	const surePayerParticipants =
		payerParticipants.length === 0
			? [{ peerId: ownerPeerId, part: 1 }]
			: payerParticipants;
	const debtParticipants = participants.filter(({ debt }) => debt.total !== 0n);
	return (
		<Button
			variant="ghost"
			className="h-auto flex-col gap-xs p-0 text-left font-normal whitespace-normal xs:flex-row"
			aria-label={t("participants.picker.label")}
			isDisabled={receiptDisabled}
			onPress={switchModal}
			testID="participants-preview"
		>
			<View className="flex flex-row items-center gap-xs">
				<Trans
					t={t}
					i18nKey="participants.payedBy"
					components={{
						text: <Text variant="h4" />,
						by: (
							<AvatarGroup>
								{surePayerParticipants.map((participant) => (
									<LoadablePeerAvatar
										key={participant.peerId}
										id={participant.peerId}
										foreign={!isOwner && payerParticipants.length !== 0}
										dimmed={payerParticipants.length === 0}
									/>
								))}
							</AvatarGroup>
						),
					}}
				/>
			</View>
			{debtParticipants.length === 0 ? null : (
				<View className="flex flex-row items-center gap-xs">
					<Trans
						t={t}
						i18nKey="participants.payedFor"
						components={{
							text: <Text variant="h4" />,
							for: (
								<AvatarGroup>
									{debtParticipants.map((participant) => (
										<LoadablePeerAvatar
											key={participant.peerId}
											id={participant.peerId}
											foreign={!isOwner}
										/>
									))}
								</AvatarGroup>
							),
						}}
					/>
				</View>
			)}
		</Button>
	);
};

const skeletonParticipants = Array.from({ length: 3 }, (_, index) => index);

export const ReceiptParticipantsPreviewSkeleton: React.FC = () => {
	const { t } = useTranslation("receipts");
	return (
		<View className="flex cursor-pointer flex-col gap-xs xs:flex-row">
			<View className="flex flex-row gap-xs">
				<Trans
					t={t}
					i18nKey="participants.payedBy"
					components={{
						text: <Text variant="h4" />,
						by: (
							<AvatarGroup>
								<SkeletonAvatar dimmed />
							</AvatarGroup>
						),
					}}
				/>
			</View>
			<View className="flex flex-row gap-xs">
				<Trans
					t={t}
					i18nKey="participants.payedFor"
					components={{
						text: <Text variant="h4" />,
						for: (
							<AvatarGroup>
								{skeletonParticipants.map((index) => (
									<SkeletonAvatar key={index} />
								))}
							</AvatarGroup>
						),
					}}
				/>
			</View>
		</View>
	);
};

export const ReceiptParticipants: React.FC<{
	debts?: ReceiptDebts;
}> = ({ debts }) => {
	const { t } = useTranslation("receipts");
	const { receiptDisabled, participants, selfPeerId, getPeersSuggestOptions } =
		useReceiptContext();
	const isOwner = useIsOwner();
	const [isModalOpen, { switchValue: switchModalOpen }] = useBooleanState();
	const isSelfAdded = participants.some(
		(participant) => participant.peerId === selfPeerId,
	);
	const [localFilterIds, setLocalFilterIds] = React.useState<PeerId[]>([]);
	const { addParticipant } = useActionsHooksContext();

	const onPeerClick = React.useCallback(
		(peerId: PeerId) => {
			setLocalFilterIds((prevIds) => [...prevIds, peerId]);
			addParticipant(peerId, "editor", {
				onSettled: () =>
					setLocalFilterIds((prevIds) => prevIds.filter((id) => id !== peerId)),
			});
		},
		[addParticipant],
	);
	const suggestOptions = React.useMemo(
		() => getPeersSuggestOptions(),
		[getPeersSuggestOptions],
	);
	return (
		<>
			<ReceiptParticipantsPreview switchModal={switchModalOpen} />
			<Modal
				label={t("participants.picker.label")}
				isOpen={isModalOpen}
				onOpenChange={switchModalOpen}
				className="max-w-xl"
				testID="participants-picker"
				header={
					<View className="flex-row items-center gap-xs">
						<Icon name="user" className="size-icon" />
						<Text variant="h3">{t("participants.picker.title")}</Text>
					</View>
				}
				bodyClassName="flex flex-col gap-md py-inset-lg"
			>
				{participants.length === 0 ? null : (
					<>
						<View className="flex flex-col gap-md sm:gap-xs">
							{participants.map((participant) => (
								<ReceiptParticipant
									key={participant.peerId}
									participant={participant}
									debtId={
										debts?.direction === "outcoming"
											? debts.debts.find(
													({ peerId }) => participant.peerId === peerId,
												)?.id
											: debts?.hasMine && participant.peerId === selfPeerId
												? debts.id
												: undefined
									}
								/>
							))}
						</View>
						<Divider />
					</>
				)}
				{isOwner ? (
					<PeersSuggest
						filterIds={participants.map((participant) => participant.peerId)}
						selected={localFilterIds}
						multiselect
						additionalIds={isSelfAdded ? [] : [selfPeerId]}
						onPeerClick={onPeerClick}
						isDisabled={receiptDisabled}
						options={suggestOptions}
						label={t("participants.picker.addLabel")}
						variant="secondary"
					/>
				) : participants.length === 0 ? (
					<EmptyCard title={t("participants.empty")} />
				) : null}
			</Modal>
		</>
	);
};
