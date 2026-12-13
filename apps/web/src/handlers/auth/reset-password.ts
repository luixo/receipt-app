import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
	passwordSchema,
	resetPasswordTokenSchema,
} from "~app/utils/validation";
import { generatePasswordData } from "~utils/server/crypto";
import { updatePasswordAndRevokeBots } from "~web/handlers/auth/utils";
import { unauthProcedure } from "~web/handlers/trpc";

export const procedure = unauthProcedure
	.meta({
		title: "Reset password",
		description:
			"Sets a new password and revokes all bot links for the account matching a valid, unexpired reset token.",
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
			.selectFrom("resetPasswordIntentions")
			.where((eb) =>
				eb("token", "=", input.token).and(
					"resetPasswordIntentions.expiresTimestamp",
					">",
					Temporal.Now.zonedDateTimeISO(),
				),
			)
			.innerJoin("users", (qb) =>
				qb.onRef("users.id", "=", "resetPasswordIntentions.userId"),
			)
			.select(["users.id as userId"])
			.limit(1)
			.executeTakeFirst();
		if (!resetPasswordIntention) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: `Reset password intention "${input.token}" does not exist or expired.`,
			});
		}
		const passwordData = await generatePasswordData(ctx, input.password);
		await database.transaction().execute(async (tx) => {
			await updatePasswordAndRevokeBots(
				tx,
				resetPasswordIntention.userId,
				passwordData,
			);
			await tx
				.deleteFrom("resetPasswordIntentions")
				.where(
					"resetPasswordIntentions.userId",
					"=",
					resetPasswordIntention.userId,
				)
				.execute();
		});
	});
