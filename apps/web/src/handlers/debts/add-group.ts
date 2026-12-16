import { TRPCError } from "@trpc/server";
import { createHash } from "node:crypto";
import { z } from "zod";

import { authProcedure } from "~web/handlers/trpc";
import { debtOperationIdSchema } from "~web/handlers/validation";

import { addDebtSchema, insertDebts } from "./add";

const addDebtGroupSchema = z.strictObject({
	operationId: debtOperationIdSchema,
	debts: z
		.array(addDebtSchema.omit({ receiptId: true }))
		.min(1)
		.max(512),
});

export const procedure = authProcedure
	.meta({
		title: "Add debt group",
		description:
			"Record all legs of a transfer or currency exchange once, including their mirrors.",
	})
	.input(addDebtGroupSchema)
	.mutation(({ ctx, input }) =>
		ctx.database.transaction().execute(async (tx) => {
			const ownerUserId = ctx.auth.userId;
			const id = input.operationId;
			const requestHash = createHash("sha256")
				.update(JSON.stringify(input.debts))
				.digest("hex");
			const claimed = await tx
				.insertInto("debtOperations")
				.values({ ownerUserId, id, requestHash })
				.onConflict((conflict) =>
					conflict.columns(["ownerUserId", "id"]).doNothing(),
				)
				.returning("id")
				.executeTakeFirst();
			if (!claimed) {
				const previous = await tx
					.selectFrom("debtOperations")
					.where("ownerUserId", "=", ownerUserId)
					.where("id", "=", id)
					.select("requestHash")
					.executeTakeFirstOrThrow();
				if (previous.requestHash !== requestHash) {
					throw new TRPCError({
						code: "CONFLICT",
						message:
							"This operation ID was already used for a different debt group.",
					});
				}
				return;
			}
			await insertDebts(
				{ ...ctx, database: tx },
				input.debts.map((debt) => ({ ...debt, generatedId: ctx.getUuid() })),
			);
		}),
	);
