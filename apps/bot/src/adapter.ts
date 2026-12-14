import { createOpenaiTranscription } from "@tanstack/ai-openai";
import {
	createOpenRouterResponsesText,
	createOpenRouterText,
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

export const transcriptionAdapter = createOpenaiTranscription(
	env.OPENROUTER_TRANSCRIPTION_MODEL,
	env.OPENROUTER_API_KEY,
	{ baseURL: "https://openrouter.ai/api/v1" },
);
