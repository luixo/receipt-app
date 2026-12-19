import { TRPCError } from "@trpc/server";
import { isNonNullish, unique } from "remeda";
import { z } from "zod";

import { debtAmountSchema, debtNoteSchema } from "~app/utils/validation";
import type { DebtId } from "~db/ids";
import { temporalSchemas } from "~utils/temporal";
import type { BatchLoadContextFn } from "~web/handlers/batch";
import { queueCallFactory } from "~web/handlers/batch";
import type { AuthorizedContext } from "~web/handlers/context";
import { authProcedure } from "~web/handlers/trpc";
import {
	currencyCodeSchema,
	peerIdSchema,
	receiptIdSchema,
} from "~web/handlers/validation";

export const addDebtSchema = z.strictObject({
	note: debtNoteSchema,
	currencyCode: currencyCodeSchema,
	peerId: peerIdSchema,
	amount: debtAmountSchema,
	timestamp: temporalSchemas.plainDate.optional(),
	receiptId: receiptIdSchema.optional(),
});

type Input = z.infer<typeof addDebtSchema>;
type Result = {
	id: DebtId;
	updatedAt: Temporal.ZonedDateTime;
	reverseAccepted: boolean | undefined;
};

const getData = async (ctx: AuthorizedContext, debts: readonly Input[]) => {
	const peerIds = unique(debts.map(({ peerId }) => peerId));
	const receiptPeerTuples = unique(
		debts
			.map(({ receiptId, peerId }) =>
				receiptId ? { receiptId, peerId } : undefined,
			)
			.filter(isNonNullish),
	);
	const [peers, debtReceiptTuples] = await Promise.all([
		ctx.database
			.selectFrom("peers")
			.leftJoin("userSettings", (qb) =>
				qb.onRef("peers.connectedUserId", "=", "userSettings.userId"),
			)
			.leftJoin("peers as peersTheir", (qb) =>
				qb
					.onRef("peersTheir.ownerUserId", "=", "peers.connectedUserId")
					.on("peersTheir.connectedUserId", "=", ctx.auth.userId),
			)
			.select([
				"peers.id as peerId",
				"peers.ownerUserId as selfUserId",
				"peers.connectedUserId as foreignUserId",
				"peersTheir.id as theirPeerId",
				"userSettings.manualAcceptDebts",
			])
			.where("peers.id", "in", peerIds)
			.execute(),
		receiptPeerTuples.length === 0
			? []
			: ctx.database
					.selectFrom("debts")
					.where((eb) =>
						eb.or(
							receiptPeerTuples.map(({ receiptId, peerId }) =>
								eb.and({
									"debts.receiptId": receiptId,
									"debts.peerId": peerId,
								}),
							),
						),
					)
					.where("debts.ownerUserId", "=", ctx.auth.userId)
					.select(["debts.peerId", "debts.receiptId"])
					.execute(),
	]);
	return { peers, debtReceiptTuples };
};

const prepareDebts = async (
	ctx: AuthorizedContext,
	inputs: readonly Input[],
) => {
	const { peers, debtReceiptTuples } = await getData(ctx, inputs);
	const peersById = new Map(peers.map((peer) => [peer.peerId, peer]));
	const existing = new Set(
		debtReceiptTuples.map(({ peerId, receiptId }) => `${peerId}/${receiptId}`),
	);
	return inputs.map((debt) => {
		const peer = peersById.get(debt.peerId);
		if (!peer) {
			return new TRPCError({
				code: "NOT_FOUND",
				message: `Peer "${debt.peerId}" does not exist.`,
			});
		}
		if (peer.selfUserId !== ctx.auth.userId) {
			return new TRPCError({
				code: "FORBIDDEN",
				message: `Peer "${debt.peerId}" is not owned by "${ctx.auth.email}".`,
			});
		}
		if (debt.peerId === peer.selfUserId) {
			return new TRPCError({
				code: "FORBIDDEN",
				message: `Cannot add a debt for yourself.`,
			});
		}
		if (debt.receiptId && existing.has(`${debt.peerId}/${debt.receiptId}`)) {
			return new TRPCError({
				code: "FORBIDDEN",
				message: `There is already a debt for peer "${debt.peerId}" in receipt "${debt.receiptId}".`,
			});
		}
		const local = {
			...debt,
			id: ctx.getUuid(),
			ownerUserId: ctx.auth.userId,
			timestamp: debt.timestamp ?? Temporal.Now.plainDateISO(),
			amount: debt.amount.toString(),
		};
		const mirror =
			peer.foreignUserId && peer.theirPeerId && !peer.manualAcceptDebts
				? {
						...local,
						ownerUserId: peer.foreignUserId,
						peerId: peer.theirPeerId,
						amount: (-debt.amount).toString(),
					}
				: undefined;
		return {
			local,
			mirror,
			reverseAccepted:
				peer.foreignUserId === null ? undefined : Boolean(mirror),
		};
	});
};

export const insertDebts = async (
	ctx: AuthorizedContext,
	inputs: readonly Input[],
	mode: "batch" | "group",
): Promise<(Result | TRPCError)[]> => {
	const prepared = await prepareDebts(ctx, inputs);
	if (mode === "group") {
		const error = prepared.find((entry) => entry instanceof TRPCError);
		if (error) {
			throw error;
		}
	}
	const debts = prepared.filter((entry) => "local" in entry);
	const receiptMirrors = debts.flatMap(({ mirror }) =>
		mirror?.receiptId ? [mirror] : [],
	);
	// A receipt mirror may already exist. Keep its ID and private note.
	if (receiptMirrors.length !== 0) {
		const mirrors = await ctx.database
			.insertInto("debts")
			.values(receiptMirrors)
			.onConflict((oc) =>
				oc
					.columns(["ownerUserId", "receiptId", "peerId"])
					.doUpdateSet((eb) => ({
						amount: eb.ref("excluded.amount"),
						currencyCode: eb.ref("excluded.currencyCode"),
						timestamp: eb.ref("excluded.timestamp"),
					})),
			)
			.returning(["id", "peerId", "receiptId"])
			.execute();
		const ids = new Map(
			mirrors.map(({ peerId, receiptId, id }) => [
				`${peerId}/${receiptId}`,
				id,
			]),
		);
		for (const { local, mirror } of debts) {
			if (mirror?.receiptId) {
				// The upsert returns one row for every receipt mirror.
				// oxlint-disable-next-line typescript/no-non-null-assertion
				local.id = ids.get(`${mirror.peerId}/${mirror.receiptId}`)!;
			}
		}
	}
	const rows = debts.flatMap(({ local, mirror }) =>
		mirror && !mirror.receiptId ? [local, mirror] : [local],
	);
	const added =
		rows.length === 0
			? []
			: await ctx.database
					.insertInto("debts")
					.values(rows)
					.returning(["id", "ownerUserId", "updatedAt"])
					.execute();
	const updatedAtById = new Map(
		added
			.filter(({ ownerUserId }) => ownerUserId === ctx.auth.userId)
			.map(({ id, updatedAt }) => [id, updatedAt]),
	);
	return prepared.map((entry) => {
		if (entry instanceof TRPCError) {
			return entry;
		}
		const {
			local: { id },
			reverseAccepted,
		} = entry;
		// Every local row was inserted above.
		// oxlint-disable-next-line typescript/no-non-null-assertion
		return { id, updatedAt: updatedAtById.get(id)!, reverseAccepted };
	});
};

const batchFn: BatchLoadContextFn<
	AuthorizedContext,
	Input,
	Result,
	TRPCError
> = (ctx) => (inputs) =>
	ctx.database
		.transaction()
		.execute((tx) => insertDebts({ ...ctx, database: tx }, inputs, "batch"));

export const procedure = authProcedure
	.meta({
		title: "Add debt",
		description:
			"Adds a debt for a given peerId, auto-accepting the mirrored debt on the counterparty's  user unless they require manual acceptance.",
	})
	.input(addDebtSchema)
	.mutation(queueCallFactory(batchFn, { cache: false }));
