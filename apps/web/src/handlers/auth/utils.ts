import { parseInitDataQuery } from "@telegram-apps/sdk-react";
import { TRPCError } from "@trpc/server";
import type { Transaction } from "kysely";
import { z } from "zod";

import type { SessionId, UserId } from "~db/ids";
import type { DB } from "~db/types.gen";
import type { PasswordData } from "~utils/server/crypto";
import { verifyTelegramInitData } from "~utils/server/crypto";
import { generateConfirmEmailEmail } from "~web/email/utils";
import type { UnauthorizedContext } from "~web/handlers/context";
import { getEmailClient } from "~web/providers/server/email";
import { env } from "~web/utils/env";

// How long a session should last
const SESSION_EXPIRATION_DURATION = { days: 30 };
// How long until session expiration left before we auto-refresh it
export const SESSION_REFRESH_DURATION = Temporal.Duration.from(
	SESSION_EXPIRATION_DURATION,
).subtract({ days: 2 });

export const getExpirationDate = () =>
	Temporal.Now.zonedDateTimeISO().add(SESSION_EXPIRATION_DURATION);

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
	{ hash, salt }: PasswordData,
	currentSession?: SessionId | null,
) => {
	await tx
		.updateTable("users")
		.set({ passwordHash: hash, passwordSalt: salt })
		.where("id", "=", userId)
		.execute();
	await tx.deleteFrom("botLinks").where("userId", "=", userId).execute();
	await tx
		.deleteFrom("resetPasswordIntentions")
		.where("userId", "=", userId)
		.execute();
	let sessions = tx.deleteFrom("sessions").where("userId", "=", userId);
	if (currentSession) {
		sessions = sessions.where("sessionId", "!=", currentSession);
	}
	await sessions.execute();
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
