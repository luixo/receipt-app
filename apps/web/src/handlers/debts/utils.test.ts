import { faker } from "@faker-js/faker";
import { describe } from "vitest";

import type { CurrencyCode } from "~app/utils/currency";
import {
	MAX_DEBT_NOTE_LENGTH,
	MIN_DEBT_NOTE_LENGTH,
} from "~app/utils/validation";
import type { PeerId, ReceiptId } from "~db/ids";
import { createAuthContext } from "~tests/backend/utils/context";
import { insertUserWithSession } from "~tests/backend/utils/data";
import { expectTRPCError } from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import type { UnauthorizedContext } from "~web/handlers/context";
import { getRandomCurrencyCode } from "~web/handlers/utils.test";

export const getRandomAmount = () =>
	(faker.datatype.boolean() ? 1n : -1n) *
	BigInt(faker.finance.amount().replace(".", ""));

export const getValidDebt = (peerId: PeerId = faker.string.uuid()) => ({
	note: faker.lorem.words(),
	currencyCode: getRandomCurrencyCode(),
	peerId,
	amount:
		BigInt(faker.finance.amount().replace(".", "")) *
		(faker.datatype.boolean() ? 1n : -1n),
});

export const syncedProps = [
	"amountMinor",
	"currencyCode",
	"id",
	"receiptId",
	"timestamp",
] as const;

export const verifyAmount = <T>(
	runProcedure: (context: UnauthorizedContext, amount: bigint) => Promise<T>,
	prefix: string,
) => {
	describe("amountMinor", () => {
		test("zero", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, 0n),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}amount": Debt amount should be non-zero`,
			);
		});

		test("rejects legacy decimal input", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, 1.001 as unknown as bigint),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}amount": Invalid input: expected bigint, received number`,
			);
		});

		test("too big", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			for (const amount of [2n ** 63n, -(2n ** 63n)]) {
				await expectTRPCError(
					() => runProcedure(context, amount),
					"BAD_REQUEST",
					`Zod error\n\nAt "${prefix}amount": Debt amount should be less than 2^63`,
				);
			}
		});
	});
};

export const verifyNote = <T>(
	runProcedure: (context: UnauthorizedContext, note: string) => Promise<T>,
	prefix: string,
) => {
	describe("note", () => {
		test("minimal length", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, "a".repeat(MIN_DEBT_NOTE_LENGTH - 1)),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}note": Minimal length for note is ${MIN_DEBT_NOTE_LENGTH}`,
			);
		});

		test("maximum length", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, "a".repeat(MAX_DEBT_NOTE_LENGTH + 1)),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}note": Maximum length for note is ${MAX_DEBT_NOTE_LENGTH}`,
			);
		});
	});
};

export const verifyCurrencyCode = <T>(
	runProcedure: (
		context: UnauthorizedContext,
		currencyCode: CurrencyCode,
	) => Promise<T>,
	prefix: string,
) => {
	describe("currencyCode", () => {
		test("invalid", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, "foo"),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}currencyCode": Currency does not exist in currency list`,
			);
		});
	});
};

export const verifyTimestamp = <T>(
	runProcedure: (
		context: UnauthorizedContext,
		timestamp: Temporal.PlainDate,
	) => Promise<T>,
	prefix: string,
) => {
	describe("timestamp", () => {
		test("not a date", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				// @ts-expect-error We test an error here
				// oxlint-disable-next-line eslint-js/no-restricted-syntax
				() => runProcedure(context, new Date()),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}timestamp": Input not instance of PlainDate`,
			);
		});
	});
};

export const verifyReceiptId = <T>(
	runProcedure: (
		context: UnauthorizedContext,
		receiptId: ReceiptId,
	) => Promise<T>,
	prefix: string,
) => {
	describe("receiptId", () => {
		test("invalid", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, "not-a-uuid"),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}receiptId": Invalid UUID`,
			);
		});
	});
};

export const verifyPeerId = <T>(
	runProcedure: (context: UnauthorizedContext, peerId: PeerId) => Promise<T>,
	prefix: string,
) => {
	describe("peerId", () => {
		test("invalid", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, "not-a-valid-uuid"),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}peerId": Invalid UUID`,
			);
		});
	});
};
