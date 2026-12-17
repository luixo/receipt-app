import { clearSessionCache, unauthProcedure } from "~web/handlers/trpc";

export const procedure = unauthProcedure
	.meta({
		title: "Clean up sessions",
		description: "Deletes all expired sessions.",
	})
	.mutation(async ({ ctx }) => {
		const revoked = await ctx.database
			.deleteFrom("sessions")
			.where("expirationTimestamp", "<", Temporal.Now.zonedDateTimeISO())
			.returning("sessionId")
			.execute();
		for (const { sessionId } of revoked) {
			clearSessionCache(sessionId);
		}
		return { count: revoked.length };
	});
