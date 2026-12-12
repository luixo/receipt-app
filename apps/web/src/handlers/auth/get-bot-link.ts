import type { SessionId } from "~db/ids";
import { authProcedure } from "~web/handlers/trpc";

const unwrapSession = (sessionId: SessionId) => {
	const telegramMatch = /tg:(?<id>\d+)/.exec(sessionId);
	if (telegramMatch) {
		return {
			type: "telegram" as const,
			id: Number(telegramMatch.groups?.id),
		};
	}
};

export const procedure = authProcedure
	.meta({
		title: "Get bot link",
		description: "Return a flag on existence of bot link",
	})
	.query(async ({ ctx }) => {
		const botSessionId = await ctx.database
			.selectFrom("sessions")
			.where((eb) =>
				eb("userId", "=", ctx.auth.userId)
					.and("botUserId", "is not", null)
					.and("expirationTimestamp", ">", Temporal.Now.zonedDateTimeISO()),
			)
			.select("botUserId")
			.executeTakeFirst();
		if (!botSessionId?.botUserId) {
			return null;
		}
		return unwrapSession(botSessionId.botUserId);
	});
