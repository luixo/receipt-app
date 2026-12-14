import { keys, mapValues } from "remeda";

import type { Tail } from "~utils/types";
import type { Bindings, Level, Logger } from "~web/providers/server/logger";

const LEVELS: Record<Level, number> = {
	fatal: 60,
	error: 50,
	warn: 40,
	info: 30,
	debug: 20,
	trace: 10,
};
type Message = [number, string, Bindings?];
type MessagesHandler = {
	addMessage: (message: Message) => void;
	getMessages: () => Message[];
	resetMessages: () => void;
};
const createMessagesHandler = (): MessagesHandler => {
	let messages: Message[] = [];
	return {
		addMessage: (message: Message) => {
			messages.push(message);
		},
		getMessages: () => messages,
		resetMessages: () => {
			messages = [];
		},
	};
};
export type LoggerMock = Logger & {
	level: Level;
	getMessages: () => Tail<Message>[];
	resetMessages: () => void;
};
export const getLogger = (
	bindings: Bindings = {},
	messagesHandler: MessagesHandler = createMessagesHandler(),
): LoggerMock => {
	const levels = mapValues(
		LEVELS,
		(levelValue) => (message: string, properties?: Bindings) => {
			const fields = { ...bindings, ...properties };
			messagesHandler.addMessage(
				keys(fields).length === 0
					? [levelValue, message]
					: [levelValue, message, fields],
			);
		},
	);
	const logger: LoggerMock = {
		level: "info",
		...levels,
		getMessages: () =>
			messagesHandler
				.getMessages()
				.filter(([value]) => value >= LEVELS[logger.level])
				.map(([, ...rest]) => rest),
		resetMessages: () => {
			messagesHandler.resetMessages();
		},
		with: (properties) =>
			getLogger({ ...bindings, ...properties }, messagesHandler),
	};
	return logger;
};
