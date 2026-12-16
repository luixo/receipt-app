import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { passwordSchema } from "~app/utils/validation";
import { generatePasswordData, getHash } from "~utils/server/crypto";
import { updatePasswordAndRevokeAccess } from "~web/handlers/auth/utils";
import { authProcedure } from "~web/handlers/trpc";

export const procedure = authProcedure
	.meta({
		title: "Change user password",
		description:
			"Verifies the previous password, changes it and revokes other sessions, bot links and pending resets.",
	})
	.input(
		z.strictObject({
			prevPassword: passwordSchema,
			password: passwordSchema,
		}),
	)
	.mutation(async ({ input, ctx }) => {
		await ctx.database.transaction().execute(async (tx) => {
			const user = await tx
				.selectFrom("users")
				.forUpdate()
				.select(["passwordHash", "passwordSalt"])
				.where("id", "=", ctx.auth.userId)
				.executeTakeFirstOrThrow();
			const isPrevPasswordValid =
				(await getHash(input.prevPassword, user.passwordSalt)) ===
				user.passwordHash;
			if (!isPrevPasswordValid) {
				throw new TRPCError({
					code: "UNAUTHORIZED",
					message: `Change password of  user "${ctx.auth.email}" failed: password doesn't match.`,
				});
			}
			const passwordData = await generatePasswordData(ctx, input.password);
			await updatePasswordAndRevokeAccess(
				tx,
				ctx.auth.userId,
				passwordData,
				ctx.authToken,
			);
		});
	});
