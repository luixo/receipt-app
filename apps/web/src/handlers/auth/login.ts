import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { AUTH_COOKIE } from "~app/utils/auth";
import { passwordSchema } from "~app/utils/validation";
import { verifyPassword } from "~utils/server/crypto";
import {
	createAuthorizationSession,
	requirePasswordHash,
} from "~web/handlers/auth/utils";
import { unauthProcedure } from "~web/handlers/trpc";
import { getAvatarUrl } from "~web/handlers/user/utils";
import { emailSchema } from "~web/handlers/validation";
import { setCookie } from "~web/utils/server/cookies";

export const procedure = unauthProcedure
	.meta({
		title: "Log in",
		description:
			"Authenticates an account by email and password and starts a new session.",
	})
	.input(
		z.strictObject({
			email: emailSchema,
			password: passwordSchema,
		}),
	)
	.mutation(async ({ input, ctx }) => {
		const { account, authToken, expirationDate } = await ctx.database
			.transaction()
			.execute(async (tx) => {
				// Keep password resets from racing session creation.
				const result = await tx
					.selectFrom("users")
					.where("email", "=", input.email.lowercase)
					.innerJoin("peers", (qb) =>
						qb.onRef("peers.connectedUserId", "=", "users.id"),
					)
					.whereRef("peers.id", "=", "peers.connectedUserId")
					.select([
						"users.id as userId",
						"users.passwordHash",
						"users.role",
						"peers.name",
						"users.confirmationToken",
						"users.avatarTimestamp",
					])
					.limit(1)
					.forUpdate("users")
					.executeTakeFirst();

				if (!result) {
					const errorMessage = `Authentication of account "${input.email.original}" failed: account not found.`;
					ctx.logger.debug(errorMessage);
					throw new TRPCError({
						code: "UNAUTHORIZED",
						message: errorMessage,
					});
				}
				const isPasswordValid = await verifyPassword(
					input.password,
					requirePasswordHash(result.passwordHash),
				);
				if (!isPasswordValid) {
					const errorMessage = `Authentication of account "${input.email.original}" failed: password is wrong.`;
					ctx.logger.debug(errorMessage);
					throw new TRPCError({
						code: "UNAUTHORIZED",
						message: errorMessage,
					});
				}
				const session = await createAuthorizationSession(
					{ ...ctx, database: tx },
					result.userId,
				);
				return { account: result, ...session };
			});
		ctx.logger.debug(
			`Authentication of account "${input.email.original}" succeed.`,
		);
		setCookie(ctx, AUTH_COOKIE, authToken, { expires: expirationDate });
		return {
			user: {
				id: account.userId,
				verified: !account.confirmationToken,
				avatarUrl: getAvatarUrl(account.userId, account.avatarTimestamp),
				role: account.role ?? undefined,
			},
			peer: {
				name: account.name,
			},
		};
	});
