import {
	defineAIPersistence,
	memoryPersistence,
	withPersistence,
} from "@tanstack/ai-persistence";
import { setTimeout } from "node:timers";

import type { UserId } from "~db/ids";

const idleTimeout = Temporal.Duration.from({ hours: 1 }).total("milliseconds");

type Thread = {
	id: string;
	userId: UserId;
	timeout: NodeJS.Timeout;
	middleware: ReturnType<typeof withPersistence>;
};

export const createThreadManager = () => {
	const threads = new Map<number, Thread>();

	const clearThread = (chatId: number) => {
		const thread = threads.get(chatId);
		if (thread) {
			clearTimeout(thread.timeout);
			threads.delete(chatId);
		}
	};

	const getThread = (chatId: number, userId: UserId) => {
		const currentThread = threads.get(chatId);
		if (currentThread?.userId === userId) {
			currentThread.timeout.refresh();
			return currentThread;
		}

		clearThread(chatId);

		const thread = {
			id: crypto.randomUUID(),
			userId,
			timeout: setTimeout(
				() => clearThread(chatId),
				idleTimeout,
			) as unknown as NodeJS.Timeout,
			middleware: withPersistence(
				defineAIPersistence({
					stores: { messages: memoryPersistence().stores.messages },
				}),
			),
		};

		threads.set(chatId, thread);
		return thread;
	};

	return { clearThread, getThread };
};
