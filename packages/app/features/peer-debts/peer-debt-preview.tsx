import type React from "react";

import { useSuspenseQuery } from "@tanstack/react-query";

import { DebtSyncStatus } from "~app/components/app/debt-sync-status";
import { suspendedFallback } from "~app/components/suspense-wrapper";
import { useFormat } from "~app/hooks/use-format";
import { useLocale } from "~app/hooks/use-locale";
import { useTrpcMutationState } from "~app/hooks/use-trpc-mutation-state";
import { formatCurrency } from "~app/utils/currency";
import { skeletonSamples } from "~app/utils/skeleton-samples";
import { useTRPC } from "~app/utils/trpc";
import { Checkbox } from "~components/checkbox";
import { Link } from "~components/link";
import { Skeleton } from "~components/skeleton";
import { SkeletonText } from "~components/skeleton-text";
import { Text } from "~components/text";
import { cn } from "~components/utils";
import type { ViewReactNode } from "~components/view";
import { View } from "~components/view";
import type { DebtId, PeerId } from "~db/ids";
import { absBigInt } from "~utils/bigint";
import { CURRENCY_CODES } from "~utils/currency-data";
import { useRng } from "~utils/random";

type DebtShape = {
	amount: ViewReactNode;
	timestamp: ViewReactNode;
	synced: ViewReactNode;
	note: ViewReactNode;
	startContent?: ViewReactNode;
};

const PeerDebtPreviewShape: React.FC<
	DebtShape & React.ComponentProps<typeof View>
> = ({
	amount,
	timestamp,
	note,
	synced,
	className,
	startContent,
	...props
}) => (
	<View
		className={cn("flex flex-1 flex-col items-stretch py-inset-xs", className)}
		testID="peer-debt-preview"
		{...props}
	>
		<View className="flex-1 flex-row gap-xs p-inset-sm sm:p-inset-xs">
			{startContent}
			<View className="flex-2">{amount}</View>
			<View className="flex-2">{timestamp}</View>
			<View className="flex-1 empty:hidden">{synced}</View>
			<View className="hidden flex-3 sm:flex">{note}</View>
		</View>
		<View className="p-inset-sm pb-inset-md sm:hidden">{note}</View>
	</View>
);

export const PeerDebtPreviewSkeleton = () => {
	const locale = useLocale();
	const rng = useRng();
	// oxlint-disable-next-line typescript/no-non-null-assertion
	const currencyCode = CURRENCY_CODES.at(rng(0, CURRENCY_CODES.length - 1))!;
	const amount = formatCurrency(
		locale,
		currencyCode,
		skeletonSamples.amount(rng, currencyCode),
	);
	return (
		<PeerDebtPreviewShape
			startContent={
				<View className="size-icon shrink-0">
					<Checkbox isDisabled variant="secondary" />
				</View>
			}
			amount={<SkeletonText sample={amount} />}
			timestamp={<SkeletonText sample="02/29/2024" />}
			synced={<Skeleton className="size-icon rounded-sm" />}
			note={<SkeletonText sample={skeletonSamples.note} />}
		/>
	);
};

const OnlyWithConnectedUser = suspendedFallback<
	React.PropsWithChildren<{ peerId: PeerId }>
>(({ peerId, children }) => {
	const trpc = useTRPC();
	const { data: peer } = useSuspenseQuery(
		trpc.peers.get.queryOptions({ id: peerId }),
	);
	if (peer.connectedUser) {
		return <>{children}</>;
	}
	return null;
}, null);

export const PeerDebtPreview = suspendedFallback<{
	debtId: DebtId;
	resolved: boolean;
	isPagePending: boolean;
	isSelected: boolean;
	onValueChange: (nextValue: boolean) => void;
}>(
	({ debtId, resolved, isPagePending, isSelected, onValueChange }) => {
		const trpc = useTRPC();
		const { data: debt } = useSuspenseQuery(
			trpc.debts.get.queryOptions({ id: debtId }),
		);
		const locale = useLocale();
		const { formatPlainDate } = useFormat();
		const lastMutationState = useTrpcMutationState<"debts.remove">(
			trpc.debts.remove.mutationKey(),
			(vars) => vars.id === debtId,
		);
		const isDisabled = isPagePending || lastMutationState?.status === "pending";
		return (
			<Link
				to="/debts/$id"
				params={{ id: debt.id }}
				className={cn(
					"overflow-hidden text-foreground first-of-type:rounded-t-2xl last-of-type:rounded-b-2xl",
					isSelected ? "bg-accent/20" : "",
				)}
			>
				<PeerDebtPreviewShape
					startContent={
						<View className="size-icon shrink-0">
							<Checkbox
								isSelected={isSelected}
								onValueChange={isDisabled ? undefined : onValueChange}
								isDisabled={isDisabled}
								variant="secondary"
							/>
						</View>
					}
					className={resolved ? "opacity-50" : undefined}
					amount={
						<Text
							className={debt.amount >= 0 ? "text-success" : "text-danger"}
							testID="preview-debt-amount"
						>
							{formatCurrency(
								locale,
								debt.currencyCode,
								absBigInt(debt.amount),
							)}
						</Text>
					}
					timestamp={<Text>{formatPlainDate(debt.timestamp)}</Text>}
					synced={
						<OnlyWithConnectedUser peerId={debt.peerId}>
							<DebtSyncStatus debt={debt} theirDebt={debt.their} />
						</OnlyWithConnectedUser>
					}
					note={<Text>{debt.note}</Text>}
				/>
			</Link>
		);
	},
	<PeerDebtPreviewSkeleton />,
);
