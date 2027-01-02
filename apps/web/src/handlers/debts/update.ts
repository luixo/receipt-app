import { TRPCError } from "@trpc/server";
import type { Updateable } from "kysely";
import { isNullish, keys, omitBy } from "remeda";
import { z } from "zod";

import type { CurrencyCode } from "~app/utils/currency";
import { rescaleMinor } from "~app/utils/money";
import { debtAmountSchema, debtNoteSchema } from "~app/utils/validation";
import type { DB } from "~db/types.gen";
import { currencyDigits } from "~utils/currency-data";
import { temporalSchemas } from "~utils/temporal";
import type { BatchLoadContextFn } from "~web/handlers/batch";
import { queueCallFactory } from "~web/handlers/batch";
import type { AuthorizedContext } from "~web/handlers/context";
import { authProcedure } from "~web/handlers/trpc";
import {
	currencyCodeSchema,
	debtIdSchema,
	parseOrBadRequest,
	receiptIdSchema,
} from "~web/handlers/validation";

const updateDebtSchema = z.strictObject({
	id: debtIdSchema,
	update: z
		.strictObject({
			amount: debtAmountSchema,
			timestamp: temporalSchemas.plainDate,
			note: debtNoteSchema,
			currencyCode: currencyCodeSchema,
			receiptId: receiptIdSchema.optional(),
		})
		.partial()
		.check((ctx) => {
			if (ctx.issues.length !== 0) {
				// Short-circuit on continuable errors
				// It doesn't make sense to nag on object emptiness if some other error happened
				return;
			}
			if (keys(ctx.value).length === 0) {
				ctx.issues.push({
					code: "custom",
					message: "Update object has to have at least one key to update",
					input: ctx.value,
				});
			}
		}),
});

type DebtUpdateObject = Updateable<DB["debts"]>;
type Input = z.infer<typeof updateDebtSchema>;

const rescaleDebt = (amount: bigint, from: CurrencyCode, to: CurrencyCode) =>
	parseOrBadRequest(debtAmountSchema, rescaleMinor(amount, from, to));

const fetchDebt = async (
	ctx: AuthorizedContext,
	id: z.infer<typeof updateDebtSchema>["id"],
) =>
	ctx.database
		.selectFrom("debts")
		.where("debts.id", "=", id)
		.where("debts.ownerUserId", "=", ctx.auth.userId)
		.forUpdate("debts")
		.innerJoin("peers", (qb) =>
			qb
				.onRef("peers.id", "=", "debts.peerId")
				.onRef("peers.ownerUserId", "=", "debts.ownerUserId"),
		)
		.leftJoin("userSettings", (qb) =>
			qb.onRef("peers.connectedUserId", "=", "userSettings.userId"),
		)
		.leftJoin("peers as peersTheir", (qb) =>
			qb
				.onRef("peersTheir.connectedUserId", "=", "debts.ownerUserId")
				.onRef("peersTheir.ownerUserId", "=", "peers.connectedUserId"),
		)
		.select([
			"debts.id",
			"debts.peerId",
			"debts.updatedAt",
			"debts.note",
			"debts.currencyCode",
			"debts.amount",
			"debts.timestamp",
			"debts.receiptId",
			"peers.connectedUserId as foreignUserId",
			"userSettings.manualAcceptDebts",
			"peersTheir.id as theirPeerId",
		])
		.executeTakeFirst();

const updateDebt = (ctx: AuthorizedContext, id: Input["id"], inputs: Input[]) =>
	ctx.database.transaction().execute(async (tx) => {
		const debt = await fetchDebt({ ...ctx, database: tx }, id);
		if (!debt) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: `Debt "${id}" does not exist on  user "${ctx.auth.email}".`,
			});
		}
		const update: Input["update"] = {};
		for (const { update: edit } of inputs) {
			// An amount entered earlier in this batch uses the previous currency.
			if (
				edit.currencyCode &&
				edit.amount === undefined &&
				update.amount !== undefined
			) {
				update.amount = rescaleDebt(
					update.amount,
					update.currencyCode ?? debt.currencyCode,
					edit.currencyCode,
				);
			}
			Object.assign(update, omitBy(edit, isNullish));
		}
		const setObject: DebtUpdateObject = { ...update };
		const { currencyCode, amount } = update;
		if (
			currencyCode &&
			amount === undefined &&
			currencyDigits(currencyCode) !== currencyDigits(debt.currencyCode)
		) {
			setObject.amount = rescaleDebt(
				debt.amount,
				debt.currencyCode,
				currencyCode,
			);
		}
		let reverseUpdated = debt.foreignUserId === null ? undefined : false;
		if (!debt.manualAcceptDebts && debt.foreignUserId && debt.theirPeerId) {
			const { theirPeerId } = debt;
			const reverseSetObject: DebtUpdateObject = omitBy(
				{ ...update, note: undefined },
				isNullish,
			);
			if (amount !== undefined) {
				reverseSetObject.amount = -amount;
			} else if (currencyCode) {
				// A partial edit must preserve the other side's own, possibly newer, amount.
				const other = await tx
					.selectFrom("debts")
					.select(["amount", "currencyCode"])
					.where("id", "=", id)
					.where("ownerUserId", "=", debt.foreignUserId)
					.where("peerId", "=", theirPeerId)
					.forUpdate()
					.executeTakeFirst();
				reverseSetObject.amount = other
					? rescaleDebt(other.amount, other.currencyCode, currencyCode)
					: -rescaleDebt(debt.amount, debt.currencyCode, currencyCode);
			}
			const mirror = await tx
				.insertInto("debts")
				.values({
					id: debt.id,
					ownerUserId: debt.foreignUserId,
					peerId: theirPeerId,
					currencyCode: debt.currencyCode,
					amount: -debt.amount,
					timestamp: debt.timestamp,
					receiptId: debt.receiptId,
					...reverseSetObject,
					note: setObject.note ?? debt.note,
				})
				.onConflict((oc) => {
					const key = oc.columns(["id", "ownerUserId"]);
					return keys(reverseSetObject).length === 0
						? key.doNothing()
						: key
								.doUpdateSet(reverseSetObject)
								.where("debts.peerId", "=", theirPeerId);
				})
				.returning("id")
				.executeTakeFirst();
			reverseUpdated = Boolean(mirror);
		}
		const { updatedAt } = await tx
			.updateTable("debts")
			.set(setObject)
			.where("id", "=", debt.id)
			.where("ownerUserId", "=", ctx.auth.userId)
			.returning("updatedAt")
			.executeTakeFirstOrThrow();
		return { updatedAt, reverseUpdated };
	});

const batchFn: BatchLoadContextFn<
	AuthorizedContext,
	z.infer<typeof updateDebtSchema>,
	Awaited<ReturnType<typeof updateDebt>>
> = (ctx) => async (inputs) => {
	// Coalesce edits of one debt, but keep unrelated debts in independent transactions.
	const updates = Map.groupBy(inputs, ({ id }) => id);
	const results = new Map(
		await Promise.all(
			[...updates].map(
				async ([id, input]) =>
					[
						id,
						await updateDebt(ctx, id, input).catch(
							(error: unknown) => error as Error,
						),
					] as const,
			),
		),
	);
	// Every input has an entry above.
	// oxlint-disable-next-line typescript/no-non-null-assertion
	return inputs.map(({ id }) => results.get(id)!);
};

export const procedure = authProcedure
	.meta({
		title: "Update debt",
		description:
			"Updates a debt owned by the current user, auto-updating the counterparty's mirrored debt unless they require manual acceptance.",
	})
	.input(updateDebtSchema)
	.mutation(queueCallFactory(batchFn, { cache: false }));
