import { z } from "zod";

import { botAuthProcedure } from "~web/handlers/trpc";
import { userIdSchema } from "~web/handlers/validation";

import { getUsageBalance } from "./utils";

const addUsageSchema = z.strictObject({
	userId: userIdSchema,
	batchId: z.uuid(),
	delta: z.number().nonnegative().multipleOf(0.00001),
});

export const procedure = botAuthProcedure
	.meta({
		title: "Add inference usage",
		description:
			"Adds inference spend and returns this month's spend and effective allowance.",
	})
	.input(addUsageSchema)
	.mutation(async ({ input, ctx }) => {
		const now = Temporal.Now.zonedDateTimeISO("UTC");
		const monthStart = now.with({ day: 1 }).startOfDay();
		const usage = await ctx.database
			.insertInto("userInferenceUsage")
			.values({
				userId: input.userId,
				spent: input.delta,
				lastResetAt: now,
				lastBatchId: input.batchId,
			})
			.onConflict((oc) =>
				oc.column("userId").doUpdateSet((eb) => {
					const duplicate = eb(
						"userInferenceUsage.lastBatchId",
						"=",
						eb.ref("excluded.lastBatchId"),
					);
					const expired = eb("userInferenceUsage.lastResetAt", "<", monthStart);
					const delta = eb.ref("excluded.spent");
					return {
						lastBatchId: eb.ref("excluded.lastBatchId"),
						spent: eb
							.case()
							.when(duplicate)
							.then(eb.ref("userInferenceUsage.spent"))
							.when(expired)
							.then(delta)
							.else(eb("userInferenceUsage.spent", "+", delta))
							.end(),
						lastResetAt: eb
							.case()
							.when(duplicate)
							.then(eb.ref("userInferenceUsage.lastResetAt"))
							.when(expired)
							.then(eb.ref("excluded.lastResetAt"))
							.else(eb.ref("userInferenceUsage.lastResetAt"))
							.end(),
					};
				}),
			)
			.returning(["spent", "limit", "lastResetAt"])
			.executeTakeFirstOrThrow();
		return getUsageBalance(usage);
	});
