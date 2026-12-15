import type { ChatMiddleware, GenerationMiddleware } from "@tanstack/ai";
import { AsyncBatcher } from "@tanstack/pacer";
import { doNothing } from "remeda";

import type {
	TRPCMutationInput,
	TRPCMutationOutput,
	TRPCQueryInput,
	TRPCQueryOutput,
} from "~app/trpc";

import { logger } from "./logger";

type UserId = TRPCQueryInput<"bot.getUsage">["userId"];
type UsageBatch = TRPCMutationInput<"bot.addUsage">;
type UsageApi = {
	getUsage: {
		query: (
			input: TRPCQueryInput<"bot.getUsage">,
		) => Promise<TRPCQueryOutput<"bot.getUsage">>;
	};
	addUsage: {
		mutate: (input: UsageBatch) => Promise<TRPCMutationOutput<"bot.addUsage">>;
	};
};

export type Usage = {
	transcriptionMiddleware: GenerationMiddleware;
	readonly exhausted: boolean;
	middleware: ChatMiddleware;
};

const idleTimeout = Temporal.Duration.from({ minutes: 5 }).total(
	"milliseconds",
);

type Write = () => Promise<void>;
type ScheduledWrite = { write: Write; due: number };
const roundCost = (cost: number) => Math.round(cost * 100_000) / 100_000;

const createWriteQueue = () => {
	const active = new Map<Write, Promise<void>>();
	const run = async (write: Write, enqueue: (item: ScheduledWrite) => void) => {
		const previous = active.get(write) ?? Promise.resolve();
		const current = previous.catch(doNothing()).then(write);
		active.set(write, current);
		try {
			await current;
		} catch (error) {
			logger.error("Failed to save AI usage", { error });
			if (active.get(write) === current) {
				enqueue({ write, due: performance.now() + 5000 });
			}
		} finally {
			if (active.get(write) === current) {
				active.delete(write);
			}
		}
	};
	const batcher = new AsyncBatcher<ScheduledWrite>(
		async (items) => {
			const writes = new Set(items.map(({ write }) => write));
			await Promise.all(
				Array.from(writes, (write) => run(write, batcher.addItem)),
			);
		},
		{
			// Pacer resets the timer on every addition. Keep the earliest deadline.
			wait: ({ store }) => {
				const deadline = store.state.items.reduce(
					(earliest, { due }) => Math.min(earliest, due),
					Infinity,
				);
				return Math.max(0, deadline - performance.now());
			},
		},
	);
	return {
		schedule: (write: Write) =>
			batcher.addItem({ write, due: performance.now() + 1000 }),
		has: (write: Write) =>
			active.has(write) ||
			batcher.store.state.items.some((item) => item.write === write),
		flush: async () => {
			// Pacer flushes queued items but does not await earlier batches.
			const batch = batcher.flush();
			const results = await Promise.allSettled(active.values());
			await batch;
			const failure = results.find((result) => result.status === "rejected");
			if (failure) {
				throw failure.reason;
			}
		},
	};
};

const createTouch = (tryEvict: () => boolean) => {
	let eviction: ReturnType<typeof setTimeout> | undefined = undefined;
	let evicted = false;
	const touch = () => {
		if (evicted) {
			return;
		}
		clearTimeout(eviction);
		eviction = setTimeout(() => {
			evicted = tryEvict();
			if (!evicted) {
				touch();
			}
		}, idleTimeout);
	};
	return touch;
};

const createAccount = async (
	userId: UserId,
	api: UsageApi,
	schedule: (write: Write) => void,
	tryEvict: (write: Write) => boolean,
) => {
	let balance = await api.getUsage.query({ userId });
	let pending = 0;
	let outstanding: UsageBatch | undefined = undefined;
	const exhausted = () => roundCost(balance.spent + pending) >= balance.limit;
	const persist = async (batch: UsageBatch) => {
		// A lost response must retry the same ID and amount, even after more charges.
		outstanding = batch;
		balance = await api.addUsage.mutate(batch);
		outstanding = undefined;
		// Carry rounding differences and any charges incurred during the write.
		pending -= batch.delta;
	};
	const write = async () => {
		if (outstanding) {
			await persist(outstanding);
		}
		const delta = roundCost(pending);
		if (delta > 0) {
			await persist({ userId, batchId: crypto.randomUUID(), delta });
		}
	};
	const touch = createTouch(() => tryEvict(write));
	const charge = (cost: number | undefined) => {
		if (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0) {
			throw new Error("Missing or invalid OpenRouter cost");
		}
		pending += cost;
		touch();
		schedule(write);
	};
	const middleware: ChatMiddleware = {
		name: "ai-usage",
		onUsage: (_ctx, { cost }) => charge(cost),
		onShouldContinue: () => !exhausted(),
	};
	const transcriptionMiddleware: GenerationMiddleware = {
		name: "ai-usage",
		onFinish: (_ctx, result) => charge(result.usage?.cost),
	};
	return {
		transcriptionMiddleware,
		get exhausted() {
			return exhausted();
		},
		middleware,
		touch,
	};
};

export const createUsageTracker = (api: UsageApi) => {
	const accounts = new Map<UserId, ReturnType<typeof createAccount>>();
	const writes = createWriteQueue();
	const load = (userId: UserId) => {
		const tryEvict = (write: Write) =>
			!writes.has(write) && accounts.delete(userId);
		const account = createAccount(userId, api, writes.schedule, tryEvict).catch(
			(error) => {
				accounts.delete(userId);
				throw error;
			},
		);
		accounts.set(userId, account);
		return account;
	};

	return {
		async get(userId: UserId) {
			const usage = await (accounts.get(userId) ?? load(userId));
			usage.touch();
			return usage;
		},
		flush: writes.flush,
	};
};
