import { TRPCError } from "@trpc/server";
import type { Updateable } from "kysely";
import { sql } from "kysely";
import { z } from "zod";

import { MAX_MINOR } from "~app/utils/money";
import { receiptNameSchema } from "~app/utils/validation";
import type { DB } from "~db/types.gen";
import { currencyDigits } from "~utils/currency-data";
import { temporalSchemas } from "~utils/temporal";
import { authProcedure } from "~web/handlers/trpc";
import { currencyCodeSchema, receiptIdSchema } from "~web/handlers/validation";

type ReceiptUpdateObject = Updateable<DB["receipts"]>;

export const procedure = authProcedure
	.meta({
		title: "Update receipt",
		description:
			"Updates the name, issued date, or currency of a receipt owned by the current  user.",
	})
	.input(
		z.strictObject({
			id: receiptIdSchema,
			update: z.discriminatedUnion("type", [
				z.strictObject({
					type: z.literal("name"),
					name: receiptNameSchema,
				}),
				z.strictObject({
					type: z.literal("issued"),
					issued: temporalSchemas.plainDate,
				}),
				z.strictObject({
					type: z.literal("currencyCode"),
					currencyCode: currencyCodeSchema,
				}),
			]),
		}),
	)
	.mutation(({ input, ctx }) =>
		ctx.database.transaction().execute(async (database) => {
			const receipt = await database
				.selectFrom("receipts")
				.select(["ownerUserId", "currencyCode"])
				.forUpdate()
				.where("id", "=", input.id)
				.limit(1)
				.executeTakeFirst();
			if (!receipt) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: `No receipt found by id "${input.id}".`,
				});
			}
			if (receipt.ownerUserId !== ctx.auth.userId) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: `Receipt "${input.id}" is not owned by "${ctx.auth.email}".`,
				});
			}
			const setObject: ReceiptUpdateObject = {};
			switch (input.update.type) {
				case "currencyCode": {
					setObject.currencyCode = input.update.currencyCode;
					const difference =
						currencyDigits(input.update.currencyCode) -
						currencyDigits(receipt.currencyCode);
					if (difference !== 0) {
						const factor = 10n ** BigInt(Math.abs(difference));
						const items = database
							.selectFrom("receiptItems")
							.where("receiptId", "=", input.id);
						const incompatible = await items
							.where(
								difference < 0
									? sql<boolean>`"priceMinor" % ${factor} <> 0`
									: sql<boolean>`"priceMinor" > ${MAX_MINOR / factor}`,
							)
							.select("id")
							.executeTakeFirst();
						if (incompatible) {
							throw new TRPCError({
								code: "BAD_REQUEST",
								message: `Receipt prices cannot be represented exactly in "${input.update.currencyCode}".`,
							});
						}
						await database
							.updateTable("receiptItems")
							.set((eb) => ({
								priceMinor: eb(
									"priceMinor",
									difference < 0 ? "/" : "*",
									factor,
								),
							}))
							.where("receiptId", "=", input.id)
							.execute();
					}
					break;
				}
				case "issued":
					setObject.issued = input.update.issued;
					break;
				case "name":
					setObject.name = input.update.name;
					break;
			}

			await database
				.updateTable("receipts")
				.set(setObject)
				.where("id", "=", input.id)
				.executeTakeFirst();
		}),
	);
