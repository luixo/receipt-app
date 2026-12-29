import React from "react";

import { useTranslation } from "react-i18next";
import { doNothing } from "remeda";

import { CurrenciesPicker } from "~app/components/app/currencies-picker";
import { LoadablePeer } from "~app/components/app/loadable-peer";
import { PageHeader } from "~app/components/page-header";
import { PeerDebtsGroup } from "~app/components/peer-debts-group";
import { getPathHooks, useNavigate } from "~app/hooks/navigation";
import { useAddDebts } from "~app/hooks/use-add-debts";
import { useBooleanState } from "~app/hooks/use-boolean-state";
import type { CurrencyCode } from "~app/utils/currency";
import { Alert } from "~components/alert";
import { BackLink } from "~components/back-link";
import { Button } from "~components/button";
import { Divider } from "~components/divider";
import { Overlay } from "~components/overlay";
import { Spinner } from "~components/spinner";
import { View } from "~components/view";

import { CurrenciesGroup } from "./currencies-group";
import { PlannedDebts } from "./planned-debts";

const { useParams, useQueryState } = getPathHooks(
	"/_protected/debts/peer/$id/exchange/all",
);

export const DebtsExchangeAllScreen = () => {
	const { t } = useTranslation("debts");
	const { id: peerId } = useParams();
	const fromState = useQueryState("from");
	const [selectedCurrencyCode, setSelectedCurrencyCode] = fromState;
	const exchangeKey = selectedCurrencyCode
		? `${peerId}:${selectedCurrencyCode}`
		: undefined;
	const { submit, retry, status } = useAddDebts(exchangeKey);
	const isDisabled =
		status === "pending" || status === "partial" || status === "unknown";
	const [
		modalOpen,
		{ switchValue: switchModalOpen, setFalse: closeModal, setTrue: openModal },
	] = useBooleanState();
	const onSelectModalCurrencyCode = React.useCallback(
		(currencyCode: CurrencyCode) => {
			setSelectedCurrencyCode(currencyCode);
			closeModal();
		},
		[closeModal, setSelectedCurrencyCode],
	);
	const navigate = useNavigate();
	React.useEffect(() => {
		if (status === "success") {
			navigate({
				to: "/debts/peer/$id",
				params: { id: peerId },
				replace: true,
			});
		}
	}, [status, navigate, peerId]);
	return (
		<>
			<PageHeader
				startContent={
					<BackLink to="/debts/peer/$id/exchange" params={{ id: peerId }} />
				}
				endContent={<LoadablePeer id={peerId} />}
			/>
			{status === "unknown" ? (
				<Alert
					status="warning"
					title={t("partialAdd.unknown")}
					description={t("partialAdd.check")}
				/>
			) : null}
			<Overlay
				className="gap-md"
				testID={isDisabled ? "suspended-overlay" : undefined}
				overlay={
					status === "pending" ? (
						<Spinner size="lg" />
					) : status === "partial" ? (
						<View />
					) : null
				}
			>
				<PeerDebtsGroup className="self-center" peerId={peerId} />
				<CurrenciesGroup
					peerId={peerId}
					isDisabled={isDisabled}
					selectedCurrencyCode={selectedCurrencyCode}
					setSelectedCurrencyCode={setSelectedCurrencyCode}
					onSelectOther={openModal}
				/>
				<CurrenciesPicker
					selectedCurrencyCode={selectedCurrencyCode}
					onChange={onSelectModalCurrencyCode}
					modalOpen={modalOpen}
					switchModalOpen={switchModalOpen}
					// oxlint-disable-next-line typescript/strict-void-return
					onLoad={doNothing}
					topQueryOptions={{ type: "debts" }}
				/>
				{selectedCurrencyCode ? (
					<>
						<Divider />
						<PlannedDebts
							key={exchangeKey}
							peerId={peerId}
							selectedCurrencyCode={selectedCurrencyCode}
							submit={
								status === "partial" || status === "unknown"
									? undefined
									: submit
							}
							isDisabled={isDisabled}
						/>
					</>
				) : null}
			</Overlay>
			{status === "partial" ? (
				<Button
					onPress={() => {
						void retry();
					}}
				>
					{t("partialAdd.retry")}
				</Button>
			) : null}
		</>
	);
};
