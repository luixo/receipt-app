import { parseInitDataQuery } from "@telegram-apps/sdk-react";
import { TRPCError } from "@trpc/server";
import type { Transaction } from "kysely";
import { z } from "zod";

import type { SessionId, UserId } from "~db/ids";
import type { DB } from "~db/types.gen";
import { verifyTelegramInitData } from "~utils/server/crypto";
import { generateConfirmEmailEmail } from "~web/email/utils";
import type { UnauthorizedContext } from "~web/handlers/context";
import { getExpirationDate } from "~web/handlers/session/expiration";
import { clearSessionCache } from "~web/handlers/trpc";
import { getEmailClient } from "~web/providers/server/email";
import { env } from "~web/utils/env";

export const requirePasswordHash = (passwordHash: string | null) => {
	if (passwordHash === null) {
		throw new TRPCError({
			code: "PRECONDITION_FAILED",
			message:
				"Request a password reset link on the login page before signing in.",
		});
	}
	return passwordHash;
};

export const createAuthorizationSession = async (
	ctx: UnauthorizedContext,
	userId: UserId,
) => {
	const uuid: SessionId = ctx.getUuid();
	const expirationDate = getExpirationDate();
	await ctx.database
		.insertInto("sessions")
		.values({
			userId,
			sessionId: uuid,
			expirationTimestamp: expirationDate,
		})
		.executeTakeFirst();
	return {
		authToken: uuid,
		expirationDate,
	};
};

export const updatePasswordAndRevokeAccess = async (
	tx: Transaction<DB>,
	userId: UserId,
	passwordHash: string,
	currentSession?: SessionId | null,
) => {
	await tx
		.updateTable("users")
		.set({ passwordHash })
		.where("id", "=", userId)
		.execute();
	await tx.deleteFrom("botLinks").where("userId", "=", userId).execute();
	await tx
		.deleteFrom("resetPasswordIntentions")
		.where("userId", "=", userId)
		.execute();
	const revoked = await tx
		.deleteFrom("sessions")
		.where("userId", "=", userId)
		.where("sessionId", "is distinct from", currentSession ?? null)
		.returning("sessionId")
		.execute();
	for (const { sessionId } of revoked) {
		clearSessionCache(sessionId);
	}
};

export const botAuthSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("telegram"),
		data: z.string(),
	}),
]);
export type BotAuth = z.infer<typeof botAuthSchema>;

export const getBotIdentity = (botAuth: BotAuth) => {
	switch (botAuth.type) {
		// oxlint-disable-next-line typescript/no-unnecessary-condition
		case "telegram": {
			const botToken = env.TELEGRAM_BOT_TOKEN;
			/* c8 ignore start */
			if (!botToken) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "Bot linking is not configured.",
				});
			}
			/* c8 ignore stop */
			const verified = verifyTelegramInitData(botAuth.data, botToken);
			if (!verified) {
				throw new TRPCError({
					code: "UNAUTHORIZED",
					message: "Invalid Telegram data.",
				});
			}
			const { user } = parseInitDataQuery(botAuth.data);
			if (!user) {
				throw new TRPCError({
					code: "UNAUTHORIZED",
					message: "Telegram user not found.",
				});
			}
			return {
				botType: botAuth.type,
				botIdentification: String(user.id),
				languageCode: user.language_code,
			};
		}
	}
};

export const sendVerificationEmail = async (
	ctx: UnauthorizedContext,
	email: string,
	token: string,
) => {
	if (!ctx.emailOptions.getActive()) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "Currently email resend is not supported",
		});
	}
	try {
		const data = await generateConfirmEmailEmail(token, ctx);
		await getEmailClient(ctx).send({ address: email, ...data });
	} catch (error) {
		throw new TRPCError({
			code: "INTERNAL_SERVER_ERROR",
			message: `Something went wrong: ${
				/* c8 ignore next */
				error instanceof Error ? error.message : String(error)
			}`,
		});
	}
};
