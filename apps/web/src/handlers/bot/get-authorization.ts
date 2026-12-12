import { z } from "zod";

import { botAuthProcedure } from "~web/handlers/trpc";

export const procedure = botAuthProcedure
	.meta({
		title: "Check bot authorization",
		description:
			"Returns whether a given bot user id currently has a valid, non-expired session.",
	})
	.input(
		z.strictObject({
			botUserId: z.string(),
		}),
	)
	.query(async ({ input, ctx }) => {
		const { database } = ctx;
		const session = await database
			.selectFrom("sessions")
			.where((eb) =>
				eb("botUserId", "=", input.botUserId).and(
					"expirationTimestamp",
					">",
					Temporal.Now.zonedDateTimeISO(),
				),
			)
			.select("sessionId")
			.limit(1)
			.executeTakeFirst();
		if (!session) {
			return;
		}
		return { sessionId: session.sessionId };
	});
