import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { voidUserTokenSchema } from "~app/utils/validation";
import { clearSessionCache, unauthProcedure } from "~web/handlers/trpc";

export const procedure = unauthProcedure
	.meta({
		title: "Void user",
		description:
			"Permanently deletes an unconfirmed user identified by its confirmation token.",
	})
	.input(
		z.strictObject({
			token: voidUserTokenSchema,
		}),
	)
	.mutation(async ({ input, ctx }) => {
		const { database } = ctx;
		return database.transaction().execute(async (tx) => {
			const user = await tx
				.selectFrom("users")
				.select(["id", "email"])
				.where("confirmationToken", "=", input.token)
				.limit(1)
				.forUpdate()
				.executeTakeFirst();
			if (!user) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "There is no user with this confirmation token.",
				});
			}
			const sessions = await tx
				.selectFrom("sessions")
				.select("sessionId")
				.where("userId", "=", user.id)
				.execute();
			await tx
				.deleteFrom("users")
				.where("users.id", "=", user.id)
				.executeTakeFirst();
			for (const { sessionId } of sessions) {
				clearSessionCache(sessionId);
			}
			return { email: user.email };
		});
	});
