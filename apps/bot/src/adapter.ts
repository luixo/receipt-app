import { createOpenRouterText } from "@tanstack/ai-openrouter";

import { env } from "./env";

export const chatAdapter = createOpenRouterText(
	env.OPENROUTER_CHAT_MODEL,
	env.OPENROUTER_API_KEY,
);
