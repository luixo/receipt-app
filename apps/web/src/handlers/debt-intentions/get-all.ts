import type { Selectable } from "kysely";

import type { DB } from "~db/types.gen";
import type { MappedNullableObject } from "~utils/types";
import { toMajor } from "~web/handlers/money";
import { authProcedure } from "~web/handlers/trpc";

export const procedure = authProcedure
	.meta({
		title: "Get all debt intentions",
		description:
			"Returns inbound debts from connected peers that are new or differ from the current  user's mirrored debt.",
	})
	.query(async ({ ctx }) => {
		const { database } = ctx;
		const debts = await database
			.selectFrom("peers")
			.where((eb) =>
				eb("peers.connectedUserId", "=", ctx.auth.userId).and(
					"peers.ownerUserId",
					"<>",
					ctx.auth.userId,
				),
			)
			.innerJoin("peers as reciprocalPeers", (qb) =>
				qb
					.onRef("reciprocalPeers.ownerUserId", "=", "peers.connectedUserId")
					.onRef("reciprocalPeers.connectedUserId", "=", "peers.ownerUserId"),
			)
			.innerJoin("debts as theirDebts", (qb) =>
				qb.onRef("theirDebts.peerId", "=", "peers.id"),
			)
			.leftJoin("debts as selfDebts", (qb) =>
				qb
					.onRef("theirDebts.id", "=", "selfDebts.id")
					.onRef("selfDebts.ownerUserId", "=", "peers.connectedUserId"),
			)
			.innerJoin("peers as peersMine", (qb) =>
				qb
					.onRef("peersMine.connectedUserId", "=", "theirDebts.ownerUserId")
					.onRef("peersMine.ownerUserId", "=", "peers.connectedUserId"),
			)
			.where((eb) =>
				eb.or([
					eb("selfDebts.id", "is", null),
					eb
						.or([
							eb(
								"selfDebts.amountMinor",
								"<>",
								eb.neg(eb.ref("theirDebts.amountMinor")),
							),
							eb(
								"selfDebts.currencyCode",
								"<>",
								eb.ref("theirDebts.currencyCode"),
							),
							eb("selfDebts.timestamp", "<>", eb.ref("theirDebts.timestamp")),
						])
						.and(
							eb("selfDebts.updatedAt", "<", eb.ref("theirDebts.updatedAt")),
						),
				]),
			)
			.select([
				"theirDebts.id",
				"theirDebts.ownerUserId",
				"theirDebts.timestamp",
				"theirDebts.updatedAt",
				"theirDebts.amountMinor",
				"theirDebts.currencyCode",
				"theirDebts.receiptId",
				"peersMine.id as peerId",
				(eb) => eb.fn.coalesce("selfDebts.note", "theirDebts.note").as("note"),
				"selfDebts.amountMinor as selfAmount",
				"selfDebts.timestamp as selfTimestamp",
				"selfDebts.currencyCode as selfCurrencyCode",
			])
			.orderBy("theirDebts.updatedAt", "desc")
			.orderBy("theirDebts.id", "desc")
			.$narrowType<
				MappedNullableObject<
					Selectable<DB["debts"]>,
					{
						selfAmount: "amountMinor";
						selfTimestamp: "timestamp";
						selfCurrencyCode: "currencyCode";
					}
				>
			>()
			.execute();
		return {
			items: debts.map((debt) => ({
				id: debt.id,
				peerId: debt.peerId,
				amount: toMajor(-debt.amountMinor),
				currencyCode: debt.currencyCode,
				updatedAt: debt.updatedAt,
				timestamp: debt.timestamp,
				note: debt.note,
				...(debt.receiptId ? { receiptId: debt.receiptId } : {}),
				...(debt.selfAmount === null
					? {}
					: {
							current: {
								amount: toMajor(debt.selfAmount),
								timestamp: debt.selfTimestamp,
								currencyCode: debt.selfCurrencyCode,
							},
						}),
			})),
		};
	});
