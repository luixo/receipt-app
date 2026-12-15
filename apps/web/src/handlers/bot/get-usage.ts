import { z } from "zod";

import { botAuthProcedure } from "~web/handlers/trpc";
import { userIdSchema } from "~web/handlers/validation";

import { getUsageBalance } from "./utils";

const getUsageSchema = z.strictObject({ userId: userIdSchema });

export const procedure = botAuthProcedure
	.meta({
		title: "Get inference usage",
		description: "Returns this month's spend and effective allowance.",
	})
	.input(getUsageSchema)
	.query(async ({ input, ctx }) => {
		const usage = await ctx.database
			.selectFrom("userInferenceUsage")
			.where("userId", "=", input.userId)
			.select(["spent", "limit", "lastResetAt"])
			.executeTakeFirst();
		return getUsageBalance(usage);
	});
