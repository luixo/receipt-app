import React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { Peer, SkeletonPeer } from "~app/components/app/peer";
import { PageHeader } from "~app/components/page-header";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import type { TRPCQueryOutput } from "~app/trpc";
import { useStoreValue } from "~app/utils/store-data";
import { PRETEND_USER_STORE_NAME } from "~app/utils/store/pretend-user";
import { useTRPC } from "~app/utils/trpc";
import { Button } from "~components/button";
import { Card } from "~components/card";
import { Divider } from "~components/divider";
import { Modal } from "~components/modal";
import { Skeleton } from "~components/skeleton";
import { Text } from "~components/text";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";
import type { PeerId } from "~db/ids";

type ModalProps = {
	isModalOpen: boolean;
	closeModal: () => void;
	email: string;
	setMockedEmail: (email: string) => void;
};

const BecomeModal: React.FC<ModalProps> = ({
	isModalOpen,
	closeModal,
	email,
	setMockedEmail,
}) => {
	const { t } = useTranslation("admin");
	const becomeUser = React.useCallback(() => {
		setMockedEmail(email);
		closeModal();
	}, [setMockedEmail, closeModal, email]);
	return (
		<Modal
			isOpen={isModalOpen}
			onOpenChange={closeModal}
			label={t("pretend.modal.label")}
			header={<Text variant="h3">{t("pretend.modal.title", { email })}</Text>}
			bodyClassName="flex-row gap-4 p-4"
		>
			<Button
				color="danger"
				variant="flat"
				onPress={becomeUser}
				className="flex-1"
			>
				{t("pretend.modal.yes")}
			</Button>
			<Button
				color="default"
				variant="bordered"
				onPress={closeModal}
				className="flex-1"
			>
				{t("pretend.modal.no")}
			</Button>
		</Modal>
	);
};

const SkeletonAdminUserCard: React.FC = () => (
	<Card bodyClassName="flex-row items-start justify-between">
		<SkeletonPeer />
	</Card>
);

const AdminUserCard: React.FC<
	TRPCQueryOutput<"admin.users">["items"][number] & {
		children?: ViewReactNode;
	}
> = ({ peer, user, children }) => (
	<Card
		testID="admin-user-card"
		bodyClassName="flex-row items-start justify-between"
	>
		<Peer
			id={peer ? peer.id : (user.id as PeerId)}
			name={peer ? peer.name : user.email}
			connectedUser={user}
			avatarProps={{ dimmed: !peer }}
		/>
		<View>{children}</View>
	</Card>
);

const AdminCard = suspendedFallback(
	() => {
		const trpc = useTRPC();
		const { data: user } = useSuspenseQuery(trpc.user.get.queryOptions());
		return (
			<AdminUserCard
				peer={{
					...user.peer,
					// Typesystem doesn't know that we use  user id as self peer id;
					id: user.user.id as PeerId,
				}}
				user={user.user}
			/>
		);
	},
	<Skeleton className="h-8 w-60 rounded-sm" />,
);

const AdminScreenInner = suspendedFallback(
	() => {
		const { t } = useTranslation("admin");
		const trpc = useTRPC();
		const { data: users } = useSuspenseQuery(trpc.admin.users.queryOptions());
		const [modalEmail, setModalEmail] = React.useState<string | undefined>();
		const [pretendUser, setPretendUser, resetPretendUser] = useStoreValue(
			PRETEND_USER_STORE_NAME,
		);
		const setPretendEmail = React.useCallback(
			(email: string) => {
				void setPretendUser({ email });
			},
			[setPretendUser],
		);
		const closeModal = React.useCallback(() => setModalEmail(undefined), []);
		const setModalEmailCurried = React.useCallback(
			(email: string) => () => {
				setModalEmail(email);
			},
			[],
		);
		const pretendUserUser = pretendUser.email
			? users.items.find((element) => element.user.email === pretendUser.email)
			: null;
		return (
			<View testID="admin-cards" className="flex flex-col items-stretch gap-2">
				{pretendUserUser ? (
					<>
						<AdminUserCard {...pretendUserUser} />
						<Button
							onPress={() => {
								void resetPretendUser();
							}}
							color="primary"
						>
							{t("pretend.resetToSelfButton")}
						</Button>
					</>
				) : (
					<AdminCard />
				)}
				<Divider />
				{users.items
					.filter((element) => pretendUser.email !== element.user.email)
					.map((element) => (
						<AdminUserCard key={element.user.id} {...element}>
							<Button
								onPress={setModalEmailCurried(element.user.email)}
								color="danger"
								variant="flat"
								testID="become-button"
							>
								{t("pretend.becomeButton")}
							</Button>
						</AdminUserCard>
					))}
				<BecomeModal
					isModalOpen={Boolean(modalEmail)}
					closeModal={closeModal}
					email={modalEmail || "unknown"}
					setMockedEmail={setPretendEmail}
				/>
			</View>
		);
	},
	<View className="flex flex-col items-stretch gap-2 px-1 py-3">
		<SkeletonAdminUserCard />
		<Divider />
		<SkeletonAdminUserCard />
		<SkeletonAdminUserCard />
		<SkeletonAdminUserCard />
	</View>,
);

export const AdminScreen = () => {
	const { t } = useTranslation("admin");
	return (
		<>
			<PageHeader>{t("pageHeader")}</PageHeader>
			<View>
				<AdminScreenInner />
			</View>
		</>
	);
};
