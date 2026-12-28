import { transformBigintToNumber } from "~web/handlers/money";
import { authProcedure } from "~web/handlers/trpc";

export const procedure = authProcedure
	.meta({
		title: "Get all debts",
		description:
			"Returns the current  user's total debt amounts, summed per currency across all peers.",
	})
	.query(async ({ ctx }) => {
		const { database } = ctx;

		const debts = await database
			.selectFrom("debts")
			.where("debts.ownerUserId", "=", ctx.auth.userId)
			.select([
				"debts.currencyCode",
				database.fn.sum<string>("debts.amount").as("sum"),
			])
			.orderBy("debts.currencyCode")
			.groupBy(["debts.currencyCode"])
			.execute();

		return {
			items: debts.map(({ currencyCode, sum }) => ({
				currencyCode,
				sum: transformBigintToNumber(BigInt(sum)),
			})),
		};
	});
