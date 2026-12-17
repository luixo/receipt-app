import { AUTH_COOKIE } from "~app/utils/auth";
import { authProcedure, clearSessionCache } from "~web/handlers/trpc";
import { setCookie } from "~web/utils/server/cookies";

export const procedure = authProcedure
	.meta({
		title: "Log out",
		description: "Ends the current session and clears the auth cookie.",
	})
	.mutation(async ({ ctx }) => {
		if (!ctx.authToken) {
			return;
		}
		const { database } = ctx;
		await database
			.deleteFrom("sessions")
			.where("sessionId", "=", ctx.authToken)
			.executeTakeFirst();
		clearSessionCache(ctx.authToken);
		setCookie(ctx, AUTH_COOKIE, "", {
			expires: Temporal.Now.zonedDateTimeISO(),
		});
	});
