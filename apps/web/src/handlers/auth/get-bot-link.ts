import { authProcedure } from "~web/handlers/trpc";

export const procedure = authProcedure
	.meta({
		title: "Get bot links",
		description: "Lists the bot identities linked to the current user.",
	})
	.query(({ ctx }) =>
		ctx.database
			.selectFrom("botLinks")
			.where("userId", "=", ctx.auth.userId)
			.selectAll()
			.orderBy("botType")
			.orderBy("botIdentification")
			.execute(),
	);
