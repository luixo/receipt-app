import {
	createOpenRouterResponsesText,
	createOpenRouterText,
	createOpenRouterTranscription,
} from "@tanstack/ai-openrouter";

import { env } from "./env";

export const chatAdapter = createOpenRouterText(
	env.OPENROUTER_CHAT_MODEL,
	env.OPENROUTER_API_KEY,
);

export const documentAdapter = createOpenRouterResponsesText(
	env.OPENROUTER_CHAT_MODEL,
	env.OPENROUTER_API_KEY,
	{
		defaultModelOptions: {
			plugins: [{ id: "file-parser", pdf: { engine: "cloudflare-ai" } }],
		},
	},
);

export const transcriptionAdapter = createOpenRouterTranscription(
	env.OPENROUTER_TRANSCRIPTION_MODEL,
	env.OPENROUTER_API_KEY,
);
