import { TRPCError } from "@trpc/server";
import type { Updateable } from "kysely";
import { keys, omitBy } from "remeda";
import { z } from "zod";

import { debtAmountSchema, debtNoteSchema } from "~app/utils/validation";
import type { DB } from "~db/types.gen";
import { temporalSchemas } from "~utils/temporal";
import type { BatchLoadContextFn } from "~web/handlers/batch";
import { queueCallFactory } from "~web/handlers/batch";
import type { AuthorizedContext } from "~web/handlers/context";
import { toMinor } from "~web/handlers/money";
import { authProcedure } from "~web/handlers/trpc";
import {
	currencyCodeSchema,
	debtIdSchema,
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

const buildSetObjects = (input: z.infer<typeof updateDebtSchema>) => {
	const amountMinor =
		input.update.amount === undefined
			? undefined
			: toMinor(input.update.amount);
	const setObject: DebtUpdateObject = omitBy(
		{
			amountMinor,
			timestamp: input.update.timestamp,
			note: input.update.note,
			currencyCode: input.update.currencyCode,
			receiptId: input.update.receiptId,
		},
		(value) => value === undefined,
	);
	const reverseSetObject = omitBy(
		{
			...setObject,
			note: undefined,
			amountMinor: amountMinor === undefined ? undefined : -amountMinor,
		},
		(value) => value === undefined,
	);
	return {
		setObject,
		reverseSetObject,
	};
};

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
			"debts.amountMinor",
			"debts.timestamp",
			"debts.receiptId",
			"peers.connectedUserId as foreignUserId",
			"userSettings.manualAcceptDebts",
			"peersTheir.id as theirPeerId",
		])
		.executeTakeFirst();

const updateDebt = (
	ctx: AuthorizedContext,
	input: z.infer<typeof updateDebtSchema>,
) =>
	ctx.database.transaction().execute(async (tx) => {
		const debt = await fetchDebt({ ...ctx, database: tx }, input.id);
		if (!debt) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: `Debt "${input.id}" does not exist on  user "${ctx.auth.email}".`,
			});
		}
		const { setObject, reverseSetObject } = buildSetObjects(input);
		let reverseUpdated = debt.foreignUserId === null ? undefined : false;
		if (!debt.manualAcceptDebts && debt.foreignUserId && debt.theirPeerId) {
			const synced = {
				currencyCode: debt.currencyCode,
				amountMinor: -debt.amountMinor,
				timestamp: debt.timestamp,
				receiptId: debt.receiptId,
				...reverseSetObject,
			};
			const mirror = await tx
				.updateTable("debts")
				.set(synced)
				.where("id", "=", debt.id)
				.where("ownerUserId", "=", debt.foreignUserId)
				.where("peerId", "=", debt.theirPeerId)
				.returning("id")
				.executeTakeFirst();
			if (!mirror) {
				await tx
					.insertInto("debts")
					.values({
						...synced,
						id: debt.id,
						ownerUserId: debt.foreignUserId,
						peerId: debt.theirPeerId,
						note: setObject.note || debt.note,
					})
					.execute();
			}
			reverseUpdated = keys(reverseSetObject).length !== 0 || !mirror;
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
	const updates = new Map<string, z.infer<typeof updateDebtSchema>>();
	for (const { id, update } of inputs) {
		updates.set(id, { id, update: { ...updates.get(id)?.update, ...update } });
	}
	const results = new Map(
		await Promise.all(
			[...updates].map(
				async ([id, input]) =>
					[
						id,
						await updateDebt(ctx, input).catch(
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
