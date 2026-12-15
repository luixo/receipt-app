import { TRPCError, initTRPC } from "@trpc/server";
import { serve } from "bun";
import { configureTrpcBunServer } from "trpc-bun";
import { z } from "zod";

import { BOT_AUTH_HEADER } from "~web/utils/server/bot";

import { env } from "./env";
import { getI18n } from "./i18n";
import type { getRunner } from "./runner";

type GeneralBot = ReturnType<typeof getRunner>["generalBot"];

const t = initTRPC.context<{ headers: Headers; bot: GeneralBot }>().create();

const authProcedure = t.procedure.use(async ({ ctx, next }) => {
	const authHeader = ctx.headers.get(BOT_AUTH_HEADER);
	if (!authHeader || authHeader !== env.BOT_AUTH_TOKEN) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "You are not authorized here",
		});
	}
	return next();
});

const router = t.router({
	notifyUserLinked: authProcedure
		.input(
			z.strictObject({
				telegramUserId: z.number(),
				languageCode: z.string().optional(),
			}),
		)
		.mutation(
			async ({ ctx: { bot }, input: { telegramUserId, languageCode } }) => {
				await bot.api.sendMessage(
					telegramUserId,
					getI18n(languageCode).authorization.success,
				);
			},
		),
});

export type BotRouter = typeof router;

export const startServer = ({ port, bot }: { port: number; bot: GeneralBot }) =>
	serve(
		configureTrpcBunServer(
			{
				router,
				endpoint: "/trpc",
				createContext: ({ req }) => ({ headers: req.headers, bot }),
			},
			{ port },
		),
	);
