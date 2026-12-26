import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { authProcedure } from "~web/handlers/trpc";
import { debtIdSchema } from "~web/handlers/validation";

export const procedure = authProcedure
	.meta({
		title: "Remove debt",
		description:
			"Removes a debt owned by the current user, and the counterparty's mirrored debt unless they require manual acceptance.",
	})
	.input(
		z.strictObject({
			id: debtIdSchema,
		}),
	)
	.mutation(async ({ input, ctx }) => {
		const removed = await ctx.database
			.with("own", (db) =>
				db
					.deleteFrom("debts")
					.using("peers")
					.where("debts.id", "=", input.id)
					.where("debts.ownerUserId", "=", ctx.auth.userId)
					.whereRef("peers.id", "=", "debts.peerId")
					.whereRef("peers.ownerUserId", "=", "debts.ownerUserId")
					.returning(["debts.id", "peers.connectedUserId"]),
			)
			.with("mirror", (db) =>
				db
					.deleteFrom("debts")
					.using("own")
					.innerJoin("peers", "peers.ownerUserId", "own.connectedUserId")
					.leftJoin(
						"userSettings",
						"userSettings.userId",
						"own.connectedUserId",
					)
					.whereRef("debts.id", "=", "own.id")
					.whereRef("debts.ownerUserId", "=", "own.connectedUserId")
					.whereRef("debts.peerId", "=", "peers.id")
					.where("peers.connectedUserId", "=", ctx.auth.userId)
					.where("userSettings.manualAcceptDebts", "is distinct from", true)
					.returning("debts.id"),
			)
			.selectFrom("own")
			.leftJoin("mirror", "mirror.id", "own.id")
			.select("mirror.id as mirrorId")
			.executeTakeFirst();
		if (!removed) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: `No debt found by id "${input.id}" on  user "${ctx.auth.email}"`,
			});
		}
		return { reverseRemoved: removed.mirrorId !== null };
	});
