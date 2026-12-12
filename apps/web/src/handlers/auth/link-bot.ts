import { z } from "zod";

import {
	botAuthSchema,
	createAuthorizationSession,
	getBotUserId,
} from "~web/handlers/auth/utils";
import { authProcedure } from "~web/handlers/trpc";

export const procedure = authProcedure
	.meta({
		title: "Link bot",
		description:
			"Verifies Telegram Mini App init data and links the resulting bot user id to a new session for the current account.",
	})
	.input(
		z.strictObject({
			botAuth: botAuthSchema,
		}),
	)
	.mutation(async ({ input, ctx }) => {
		const botUserId = getBotUserId(input.botAuth);
		await ctx.database.transaction().execute(async (tx) => {
			await tx
				.deleteFrom("sessions")
				.where("botUserId", "=", botUserId)
				.executeTakeFirst();
			await createAuthorizationSession(
				{ ...ctx, database: tx },
				ctx.auth.userId,
				botUserId,
			);
		});
	});
