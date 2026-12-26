import type { AggregatedDebt, AggregatedDebts } from "~app/trpc-types";
import type { CurrencyCode } from "~app/utils/currency";
import { upsertInArray } from "~utils/array";
import { round } from "~utils/math";

import type {
	ControllerContext,
	ControllerWith,
	SnapshotFn,
	UpdateFn,
} from "../../types";
import { applyUpdateFnWithRevert, getUpdatedData, withRef } from "../utils";

type Controller = ControllerWith<{
	procedure: ControllerContext["trpc"]["debts"]["getAll"];
}>;

const updateAllSums =
	({ queryClient, procedure }: Controller) =>
	(updater: UpdateFn<AggregatedDebt[]>) =>
		withRef<AggregatedDebts | undefined>((ref) => {
			queryClient.setQueryData(procedure.queryKey(), (prevDebts) => {
				ref.current = prevDebts;
				return getUpdatedData(prevDebts, (prevData) => ({
					...prevData,
					items: updater(prevData.items),
				}));
			});
		});

const update =
	(controller: Controller, currencyCode: CurrencyCode) =>
	(updater: UpdateFn<number>) =>
		withRef<number | undefined>((ref) => {
			updateAllSums(controller)((prevData) =>
				upsertInArray<(typeof prevData)[number]>(
					prevData,
					(entry) => entry.currencyCode === currencyCode,
					(entry) => {
						ref.current = entry.sum;
						return { ...entry, sum: round(updater(entry.sum)) };
					},
					{ currencyCode, sum: 0 },
				),
			);
		}).current;

const invalidate =
	({ queryClient, procedure }: Controller) =>
	() =>
		queryClient.invalidateQueries(procedure.queryFilter());

export const getController = ({ queryClient, trpc }: ControllerContext) => {
	const controller = { queryClient, procedure: trpc.debts.getAll };
	return {
		update: (currencyCode: CurrencyCode, updater: UpdateFn<number>) =>
			update(controller, currencyCode)(updater),
		invalidate: invalidate(controller),
	};
};

export const getRevertController = ({
	queryClient,
	trpc,
}: ControllerContext) => {
	const controller = { queryClient, procedure: trpc.debts.getAll };
	return {
		update: (
			currencyCode: CurrencyCode,
			updater: UpdateFn<number>,
			revertUpdater: SnapshotFn<number>,
		) =>
			applyUpdateFnWithRevert(
				update(controller, currencyCode),
				updater,
				revertUpdater,
			),
		invalidate: invalidate(controller),
	};
};
