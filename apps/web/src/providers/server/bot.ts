import type { TRPCLink } from "@trpc/client";
import { createTRPCClient } from "@trpc/client";

import type { BotRouter } from "~bot/server";

export type BotOptions = {
	links: TRPCLink<BotRouter>[];
};

export const createBotTrpcClient = (options: BotOptions) =>
	createTRPCClient<BotRouter>({
		links: options.links,
	});
