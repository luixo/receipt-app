import type { BotRouter } from "~bot/server";
import type { Request } from "~tests/backend/utils/mocks/trpc-link";
import { createMockLink } from "~tests/backend/utils/mocks/trpc-link";
import type { BotOptions } from "~web/providers/server/bot";

export type BotOptionsMock = BotOptions & {
	setBroken: (next: boolean) => void;
	getRequests: () => Request[];
};
export const getBotOptions = (): BotOptionsMock => {
	let innerBroken = false;
	const response = () => {
		if (innerBroken) {
			throw new Error("Test context broke bot service error");
		}
	};
	const { link, requests } = createMockLink<BotRouter>(response);
	return {
		setBroken: (next: boolean) => {
			innerBroken = next;
		},
		links: [link],
		getRequests: () => requests,
	};
};
