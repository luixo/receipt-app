import { TRPCError } from "@trpc/server";
import type { Updateable } from "kysely";
import { z } from "zod";

import {
	priceSchema,
	quantitySchema,
	receiptItemNameSchema,
} from "~app/utils/validation";
import type { DB } from "~db/types.gen";
import { getAccessRole } from "~web/handlers/receipts/utils";
import { authProcedure } from "~web/handlers/trpc";
import {
	currencyCodeSchema,
	receiptItemIdSchema,
} from "~web/handlers/validation";

export const procedure = authProcedure
	.meta({
		title: "Update receipt item",
		description:
			"Updates the name, price, or quantity of an item by id on its receipt.",
	})
	.input(
		z.strictObject({
			id: receiptItemIdSchema,
			update: z.discriminatedUnion("type", [
				z.strictObject({
					type: z.literal("name"),
					name: receiptItemNameSchema,
				}),
				z.strictObject({
					type: z.literal("price"),
					price: priceSchema,
					currencyCode: currencyCodeSchema,
				}),
				z.strictObject({
					type: z.literal("quantity"),
					quantity: quantitySchema,
				}),
			]),
		}),
	)
	.mutation(({ input, ctx }) =>
		ctx.database.transaction().execute(async (database) => {
			const receiptItem = await database
				.selectFrom("receiptItems")
				.innerJoin("receipts", (qb) =>
					qb.onRef("receipts.id", "=", "receiptItems.receiptId"),
				)
				.select([
					"receipts.id as receiptId",
					"receipts.ownerUserId",
					"receipts.currencyCode",
				])
				.forShare("receipts")
				.where("receiptItems.id", "=", input.id)
				.limit(1)
				.executeTakeFirst();
			if (!receiptItem) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: `Receipt item "${input.id}" is not found.`,
				});
			}
			if (receiptItem.receiptId === input.id) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: `Payers receipt item cannot be updated.`,
				});
			}
			const accessRole = await getAccessRole(
				database,
				{ id: receiptItem.receiptId, ownerUserId: receiptItem.ownerUserId },
				ctx.auth.userId,
			);
			if (!accessRole) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: `Receipt "${receiptItem.receiptId}" is not allowed to be modified by "${ctx.auth.email}".`,
				});
			}
			if (accessRole !== "owner" && accessRole !== "editor") {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: `Receipt "${receiptItem.receiptId}" is not allowed to be modified by "${ctx.auth.email}" with role "${accessRole}"`,
				});
			}
			let setObject: Updateable<DB["receiptItems"]> = {};
			switch (input.update.type) {
				case "name":
					setObject = { name: input.update.name };
					break;
				case "price":
					if (receiptItem.currencyCode !== input.update.currencyCode) {
						throw new TRPCError({
							code: "CONFLICT",
							message: `Currency changed on receipt "${receiptItem.receiptId}". Reload before editing a price.`,
						});
					}
					setObject = { priceMinor: input.update.price };
					break;
				case "quantity":
					setObject = { quantity: input.update.quantity.toString() };
					break;
			}
			await database
				.updateTable("receiptItems")
				.set(setObject)
				.where("id", "=", input.id)
				.executeTakeFirst();
		}),
	);
