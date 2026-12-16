import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
	passwordSchema,
	resetPasswordTokenSchema,
} from "~app/utils/validation";
import { generatePasswordData } from "~utils/server/crypto";
import { updatePasswordAndRevokeAccess } from "~web/handlers/auth/utils";
import { unauthProcedure } from "~web/handlers/trpc";

export const procedure = unauthProcedure
	.meta({
		title: "Reset password",
		description:
			"Resets a password once and revokes all sessions, bot links and pending resets.",
	})
	.input(
		z.strictObject({
			token: resetPasswordTokenSchema,
			password: passwordSchema,
		}),
	)
	.mutation(async ({ input, ctx }) => {
		const { database } = ctx;
		const resetPasswordIntention = await database
			.transaction()
			.execute(async (tx) => {
				// Serialize even different reset links for the same user before consuming one.
				await tx
					.selectFrom("users")
					.select("id")
					.where(
						"id",
						"in",
						tx
							.selectFrom("resetPasswordIntentions")
							.select("userId")
							.where("token", "=", input.token),
					)
					.forUpdate()
					.execute();
				const intention = await tx
					.deleteFrom("resetPasswordIntentions")
					.where("token", "=", input.token)
					.where("expiresTimestamp", ">", Temporal.Now.zonedDateTimeISO())
					.returning("userId")
					.executeTakeFirst();
				if (intention) {
					await updatePasswordAndRevokeAccess(
						tx,
						intention.userId,
						await generatePasswordData(ctx, input.password),
					);
				}
				return intention;
			});
		if (!resetPasswordIntention) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "Reset password intention does not exist or expired.",
			});
		}
	});
