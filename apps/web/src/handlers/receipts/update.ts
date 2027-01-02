import { TRPCError } from "@trpc/server";
import type { Updateable } from "kysely";
import { sql } from "kysely";
import { z } from "zod";

import { rescaleMinor } from "~app/utils/money";
import { priceSchema, receiptNameSchema } from "~app/utils/validation";
import type { DB } from "~db/types.gen";
import { currencyDigits } from "~utils/currency-data";
import { temporalSchemas } from "~utils/temporal";
import { authProcedure } from "~web/handlers/trpc";
import {
	currencyCodeSchema,
	parseOrBadRequest,
	receiptIdSchema,
} from "~web/handlers/validation";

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
					const { currencyCode } = input.update;
					setObject.currencyCode = currencyCode;
					const delta =
						currencyDigits(currencyCode) - currencyDigits(receipt.currencyCode);
					if (delta !== 0) {
						const prices = await database
							.selectFrom("receiptItems")
							.where("receiptId", "=", input.id)
							.where("price", "!=", 0n)
							.select("price")
							.forUpdate()
							.execute();
						for (const { price } of prices) {
							parseOrBadRequest(
								priceSchema,
								rescaleMinor(price, receipt.currencyCode, currencyCode),
							);
						}
						const factor = 10n ** BigInt(Math.abs(delta));
						await database
							.updateTable("receiptItems")
							.set((eb) => ({
								price:
									delta < 0
										? sql<bigint>`round(${eb.ref("price")}::numeric / ${factor})`
										: eb("price", "*", factor),
							}))
							.where("receiptId", "=", input.id)
							.where("price", "!=", 0n)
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
