import { z } from "zod";

import { botAuthSchema, getBotIdentity } from "~web/handlers/auth/utils";
import { authProcedure } from "~web/handlers/trpc";
import { createBotTrpcClient } from "~web/providers/server/bot";

export const procedure = authProcedure
	.meta({
		title: "Link bot",
		description: "Links bot identity to the current user.",
	})
	.input(
		z.strictObject({
			botAuth: botAuthSchema,
		}),
	)
	.mutation(async ({ input, ctx }) => {
		const { botType, botIdentification, languageCode } = getBotIdentity(
			input.botAuth,
		);
		const botTrpcClient = createBotTrpcClient(ctx.botOptions);
		const { userId } = ctx.auth;
		const changedLink = await ctx.database
			.insertInto("botLinks")
			.values({ botType, botIdentification, userId })
			.onConflict((oc) =>
				oc
					.columns(["botType", "botIdentification"])
					.doUpdateSet({ userId })
					.where("botLinks.userId", "!=", userId),
			)
			.returning("botIdentification")
			.executeTakeFirst();
		if (changedLink) {
			void botTrpcClient.notifyUserLinked
				.mutate({
					telegramUserId: Number(changedLink.botIdentification),
					languageCode,
				})
				.catch(() => {
					ctx.logger.warn("Failed to notify bot of account link", { userId });
				});
		}
	});
