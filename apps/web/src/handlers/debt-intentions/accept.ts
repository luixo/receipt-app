import { TRPCError } from "@trpc/server";
import { z } from "zod";

import type { UserId } from "~db/ids";
import type { BatchLoadContextFn } from "~web/handlers/batch";
import { queueCallFactory } from "~web/handlers/batch";
import type { AuthorizedContext } from "~web/handlers/context";
import { authProcedure } from "~web/handlers/trpc";
import { debtIdSchema } from "~web/handlers/validation";

const acceptIntentionSchema = z.strictObject({
	id: debtIdSchema,
});

type Input = z.infer<typeof acceptIntentionSchema>;

const fetchIntentions = (ctx: AuthorizedContext, inputs: readonly Input[]) =>
	ctx.database
		.selectFrom("debts as theirDebts")
		.distinctOn("theirDebts.id")
		.where((eb) =>
			eb(
				"theirDebts.id",
				"in",
				inputs.map((input) => input.id),
			).and("theirDebts.ownerUserId", "<>", ctx.auth.userId),
		)
		.innerJoin("peers", (qb) =>
			qb
				.onRef("peers.connectedUserId", "=", "theirDebts.ownerUserId")
				.on("peers.ownerUserId", "=", ctx.auth.userId),
		)
		.innerJoin("peers as theirPeers", (qb) =>
			qb
				.onRef("theirPeers.id", "=", "theirDebts.peerId")
				.on("theirPeers.connectedUserId", "=", ctx.auth.userId),
		)
		.leftJoin("debts as selfDebts", (qb) =>
			qb
				.onRef("selfDebts.id", "=", "theirDebts.id")
				.on("selfDebts.ownerUserId", "=", ctx.auth.userId),
		)
		.select([
			"theirDebts.id",
			"theirDebts.amount",
			"theirDebts.note",
			"theirDebts.timestamp",
			"theirDebts.currencyCode",
			"theirDebts.receiptId",
			"selfDebts.id as selfId",
			"peers.id as foreignPeerId",
		])
		.execute();

type FetchedIntention = Awaited<ReturnType<typeof fetchIntentions>>[number];

export const acceptNewIntentions = async (
	ctx: AuthorizedContext,
	ownerUserId: UserId,
	intentions: FetchedIntention[],
) => {
	const createdIntentions = intentions.filter((intention) => !intention.selfId);
	if (createdIntentions.length === 0) {
		return [];
	}
	return ctx.database
		.insertInto("debts")
		.values(
			createdIntentions.map((intention) => ({
				id: intention.id,
				ownerUserId,
				peerId: intention.foreignPeerId,
				currencyCode: intention.currencyCode,
				amount: -intention.amount,
				timestamp: intention.timestamp,
				note: intention.note,
				receiptId: intention.receiptId,
			})),
		)
		.returning(["debts.id", "debts.updatedAt"])
		.execute();
};

const batchFn: BatchLoadContextFn<
	AuthorizedContext,
	Input,
	{ updatedAt: Temporal.ZonedDateTime },
	TRPCError
> = (ctx) => (inputs) =>
	ctx.database.transaction().execute(async (tx) => {
		const context = { ...ctx, database: tx };
		const intentions = await fetchIntentions(context, inputs);
		const updated = await Promise.all(
			intentions
				.filter(({ selfId }) => selfId)
				.map(({ id, amount, currencyCode, timestamp }) =>
					tx
						.updateTable("debts")
						.set({
							amount: -amount,
							currencyCode,
							timestamp,
						})
						.where("id", "=", id)
						.where("ownerUserId", "=", ctx.auth.userId)
						.returning(["id", "updatedAt"])
						.executeTakeFirstOrThrow(),
				),
		);
		const added = await acceptNewIntentions(
			context,
			ctx.auth.userId,
			intentions,
		);
		const results = new Map(
			[...updated, ...added].map(({ id, updatedAt }) => [id, { updatedAt }]),
		);
		return inputs.map(
			({ id }) =>
				results.get(id.toLowerCase()) ??
				new TRPCError({
					code: "NOT_FOUND",
					message: `Intention for debt "${id}" is not found.`,
				}),
		);
	});

export const procedure = authProcedure
	.meta({
		title: "Accept debt intention",
		description:
			"Accepts a counterparty's pending debt change for a given debt id by creating or updating the mirrored debt on the current  user.",
	})
	.input(acceptIntentionSchema)
	.mutation(queueCallFactory(batchFn, { cache: false }));
