import { z } from "zod";

import { botAuthSchema, getBotIdentity } from "~web/handlers/auth/utils";
import { authProcedure } from "~web/handlers/trpc";

export const procedure = authProcedure
	.meta({
		title: "Link bot",
		description:
			"Verifies Telegram Mini App init data and links the Telegram identity to the current user.",
	})
	.input(
		z.strictObject({
			botAuth: botAuthSchema,
		}),
	)
	.mutation(async ({ input, ctx }) => {
		const identity = getBotIdentity(input.botAuth);
		await ctx.database
			.insertInto("botLinks")
			.values({ ...identity, userId: ctx.auth.userId })
			.onConflict((oc) =>
				oc
					.columns(["botType", "botIdentification"])
					.doUpdateSet({ userId: ctx.auth.userId }),
			)
			.execute();
	});
