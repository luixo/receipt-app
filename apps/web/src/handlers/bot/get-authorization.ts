import { botAuthProcedure } from "~web/handlers/trpc";
import { botIdentitySchema } from "~web/handlers/validation";

export const procedure = botAuthProcedure
	.meta({
		title: "Check bot authorization",
		description: "Returns the current account link for a bot identity.",
	})
	.input(botIdentitySchema)
	.query(({ input, ctx }) =>
		ctx.database
			.selectFrom("botLinks")
			.where("botType", "=", input.botType)
			.where("botIdentification", "=", input.botIdentification)
			.selectAll()
			.executeTakeFirst(),
	);
