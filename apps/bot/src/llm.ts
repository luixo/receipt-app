import type { ChatMiddleware, StreamChunk } from "@tanstack/ai";
import {
	EventType,
	chat,
	combineStrategies,
	maxIterations,
	untilFinishReason,
} from "@tanstack/ai";
import { clearToolResults, withCompaction } from "@tanstack/ai-compaction";

import { chatAdapter } from "./adapter";
import { getSystemPrompt } from "./chat";
import type { getMessageContent } from "./content";
import type { Dictionary } from "./i18n";
import type { ToolContext } from "./tools";
import { tools } from "./tools";
import type { Usage } from "./usage";

type LocalContext = Parameters<typeof llmReply>[2];

// oxlint-disable-next-line func-style
async function* textDeltas(
	chunks: AsyncIterable<StreamChunk>,
	{ i18n, usage }: LocalContext,
) {
	let currentMessageId: string | undefined = undefined;
	let loopStopped = false;
	for await (const chunk of chunks) {
		if (chunk.type === EventType.RUN_ERROR) {
			throw new Error(chunk.message);
		}
		if (chunk.type === EventType.TEXT_MESSAGE_CONTENT && chunk.delta) {
			if (!currentMessageId && !chunk.delta.trim()) {
				continue;
			}
			// With tools, one run can hold several assistant messages (text → tool call → more text). Keep them apart.
			else if (currentMessageId && chunk.messageId !== currentMessageId) {
				yield "\n\n";
			}
			currentMessageId = chunk.messageId;
			yield chunk.delta;
		}
		if (chunk.type === EventType.RUN_FINISHED) {
			loopStopped = chunk.metadata?.tanstack?.loopStopped === true;
		}
	}
	if (loopStopped) {
		const message = usage.exhausted
			? i18n.chat.allowanceOut
			: i18n.chat.stepLimits;
		yield `${currentMessageId ? "\n\n" : ""}${message} ${i18n.chat.checkChanges}`;
	} else if (!currentMessageId) {
		throw new Error("Inference finished without a text response");
	}
}

export const llmReply = async (
	{
		threadId,
		content,
	}: {
		threadId: string;
		content: NonNullable<Awaited<ReturnType<typeof getMessageContent>>>;
	},
	{
		showTyping,
		replyWithDraft,
		toolContext,
		middlewares = [],
	}: {
		toolContext: ToolContext;
		middlewares?: ChatMiddleware<ToolContext>[];
		showTyping: () => Promise<() => void>;
		replyWithDraft: (
			iterable: Iterable<string> | AsyncIterable<string>,
		) => Promise<void>;
	},
	ctx: {
		i18n: Dictionary;
		abortController: AbortController;
		usage: Usage;
	},
) => {
	const clearTyping = await showTyping();
	const middleware: ChatMiddleware<ToolContext>[] = [
		...middlewares,
		withCompaction({
			maxTokens: 30_000,
			strategy: clearToolResults({ keepRecentToolResults: 6 }),
		}),
	];

	try {
		const chunks = chat({
			adapter: chatAdapter,
			agentLoopStrategy: combineStrategies([
				maxIterations(15),
				untilFinishReason(["length"]),
			]),
			systemPrompts: [getSystemPrompt(ctx.i18n)],
			messages: [{ role: "user", content }],
			threadId,
			middleware,
			tools,
			context: toolContext,
			abortController: ctx.abortController,
			reasoning: "off",
			modelOptions: {
				models: ["google/gemini-3.1-flash-lite"],
				sessionId: threadId,
			},
		});
		await replyWithDraft(textDeltas(chunks, ctx));
	} finally {
		clearTyping();
	}
};
