import type { ModelMessage } from "@tanstack/ai";
import { defineAIPersistence, withPersistence } from "@tanstack/ai-persistence";

import type { UserId } from "~db/ids";
import { getRedisClient } from "~web/providers/server/cache-db";

const idleTimeout = 60 * 60;

type Thread = {
	id: string;
	userId: UserId;
	messages: ModelMessage[];
};

const getKey = (chatId: number) => `bot:telegram:chat:${chatId}`;

const db = {
	get: async (chatId: number) => {
		const database = await getRedisClient();
		const stored = await database.getEx(getKey(chatId), {
			type: "EX",
			value: idleTimeout,
		});
		return stored === null ? undefined : (JSON.parse(stored) as Thread);
	},
	set: async (chatId: number, thread: Thread) => {
		const database = await getRedisClient();
		await database.setEx(getKey(chatId), idleTimeout, JSON.stringify(thread));
	},
	delete: async (chatId: number) => {
		const database = await getRedisClient();
		await database.del(getKey(chatId));
	},
};

export const clearThread = (chatId: number) => db.delete(chatId);

export const getThread = async (chatId: number, userId: UserId) => {
	const previous = await db.get(chatId);
	const thread: Thread =
		previous?.userId === userId
			? previous
			: { id: crypto.randomUUID(), userId, messages: [] };
	const save = async (messages: ModelMessage[]) => {
		await db.set(chatId, { ...thread, messages });
		thread.messages = messages;
	};
	if (thread !== previous) {
		await save([]);
	}

	const middleware = withPersistence(
		defineAIPersistence({
			stores: {
				messages: {
					loadThread: () => Promise.resolve(thread.messages),
					saveThread: (_threadId, messages) => save(messages),
				},
			},
		}),
	);

	return { id: thread.id, middleware };
};
