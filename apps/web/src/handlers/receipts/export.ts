import { TRPCError } from "@trpc/server";

import { authProcedure } from "~web/handlers/trpc";

import { getOwnReceipts } from "./utils";

// Spreadsheet applications can evaluate even quoted cells as formulas.
const text = (value: string) =>
	/^\s*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(value) ? `'${value}` : value;

const csv = (headers: string, rows: string[][]) =>
	[
		headers,
		...rows.map((row) =>
			row.map((field) => `"${field.replaceAll('"', '""')}"`).join(","),
		),
		"",
	].join("\r\n");

export const procedure = authProcedure
	.meta({
		title: "Export receipts",
		description:
			"Downloads the signed-in user's own receipts and debts as CSV files.",
	})
	.query(async ({ ctx }) => {
		const { userId } = ctx.auth;
		if (!ctx.authToken || userId !== ctx.realAuth.userId) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "Sign in to your own account to export receipts.",
			});
		}
		const files = await ctx.database
			.transaction()
			.setIsolationLevel("repeatable read")
			.setAccessMode("read only")
			.execute(async (tx) => {
				const owned = getOwnReceipts(tx, userId);
				const ids = owned.select("id");
				const receipts = await owned
					.select(["id", "name", "issued", "currencyCode"])
					.orderBy("issued")
					.orderBy("id")
					.execute();
				const items = await tx
					.selectFrom("receiptItems")
					.where("receiptId", "in", ids)
					.whereRef("id", "!=", "receiptId")
					.select(["receiptId", "id", "name", "price", "quantity"])
					.orderBy("receiptId")
					.orderBy("id")
					.execute();
				const participants = await tx
					.selectFrom("receiptParticipants")
					.innerJoin("peers", "peers.id", "receiptParticipants.peerId")
					.where("peers.ownerUserId", "=", userId)
					.where("receiptId", "in", ids)
					.select(["receiptId", "peerId", "peers.name", "role"])
					.orderBy("receiptId")
					.orderBy("peerId")
					.execute();
				const shares = async (
					table: "receiptItemConsumers" | "receiptItemPayers",
				) =>
					tx
						.selectFrom(table)
						.innerJoin("receiptItems", "receiptItems.id", "itemId")
						.where("receiptItems.receiptId", "in", ids)
						.select(["receiptId", "itemId", "peerId", "part"])
						.orderBy("receiptId")
						.orderBy("itemId")
						.orderBy("peerId")
						.execute();
				const consumers = await shares("receiptItemConsumers");
				const payers = await shares("receiptItemPayers");
				const debts = await tx
					.selectFrom("debts")
					.innerJoin("peers", "peers.id", "debts.peerId")
					.where("debts.ownerUserId", "=", userId)
					.where("peers.ownerUserId", "=", userId)
					.select([
						"debts.id",
						"receiptId",
						"peerId",
						"peers.name",
						"amount",
						"currencyCode",
						"timestamp",
						"note",
					])
					.orderBy("timestamp")
					.orderBy("debts.id")
					.execute();

				return {
					"receipts.csv": csv(
						"receipt_id,name,issued,currency",
						receipts.map((r) => [
							r.id,
							text(r.name),
							r.issued.toString(),
							text(r.currencyCode),
						]),
					),
					"items.csv": csv(
						"receipt_id,item_id,name,price,quantity",
						items.map((i) => [
							i.receiptId,
							i.id,
							text(i.name),
							i.price,
							i.quantity,
						]),
					),
					"participants.csv": csv(
						"receipt_id,peer_id,name,role",
						participants.map((p) => [
							p.receiptId,
							p.peerId,
							text(p.name),
							p.role,
						]),
					),
					"shares.csv": csv("receipt_id,item_id,peer_id,role,part", [
						...consumers.map((s) =>
							// The synthetic item stores the payers for the whole receipt.
							s.itemId === s.receiptId
								? [s.receiptId, "", s.peerId, "payer", s.part]
								: [s.receiptId, s.itemId, s.peerId, "consumer", s.part],
						),
						...payers.map((s) => [
							s.receiptId,
							s.itemId,
							s.peerId,
							"payer",
							s.part,
						]),
					]),
					"debts.csv": csv(
						"debt_id,receipt_id,peer_id,name,amount,currency,date,note",
						debts.map((d) => [
							d.id,
							d.receiptId ?? "",
							d.peerId,
							text(d.name),
							d.amount,
							text(d.currencyCode),
							d.timestamp.toString(),
							text(d.note),
						]),
					),
				};
			});
		return new globalThis.Bun.Archive(files, { format: "zip" }).bytes();
	});
