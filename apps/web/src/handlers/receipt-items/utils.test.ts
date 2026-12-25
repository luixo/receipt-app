import { faker } from "@faker-js/faker";
import { describe } from "vitest";

import {
	MAX_RECEIPT_ITEM_NAME_LENGTH,
	MIN_RECEIPT_ITEM_NAME_LENGTH,
} from "~app/utils/validation";
import type { ReceiptItemId } from "~db/ids";
import { createAuthContext } from "~tests/backend/utils/context";
import { insertUserWithSession } from "~tests/backend/utils/data";
import { expectTRPCError } from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import type { UnauthorizedContext } from "~web/handlers/context";

export const getValidReceiptItem = (
	receiptId = faker.string.uuid(),
	currencyCode = "USD",
) => ({
	receiptId,
	currencyCode,
	name: faker.lorem.words(),
	price: BigInt(faker.finance.amount().replace(".", "")),
	quantity: faker.number.int({ min: 1, max: 100 }),
});

export const verifyName = <T>(
	runProcedure: (context: UnauthorizedContext, name: string) => Promise<T>,
	prefix: string,
) => {
	describe("name", () => {
		test("minimal length", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() =>
					runProcedure(context, "a".repeat(MIN_RECEIPT_ITEM_NAME_LENGTH - 1)),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}name": Minimal length for receipt item name is ${MIN_RECEIPT_ITEM_NAME_LENGTH}`,
			);
		});

		test("maximum length", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() =>
					runProcedure(context, "a".repeat(MAX_RECEIPT_ITEM_NAME_LENGTH + 1)),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}name": Maximum length for receipt item name is ${MAX_RECEIPT_ITEM_NAME_LENGTH}`,
			);
		});
	});
};

export const verifyPrice = <T>(
	runProcedure: (context: UnauthorizedContext, price: bigint) => Promise<T>,
	prefix: string,
) => {
	describe("price", () => {
		test("negative", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, -1n),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}price": Price should be greater than 0`,
			);
		});

		test("zero", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, 0n),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}price": Price should be non-zero`,
			);
		});

		test("rejects legacy decimal input", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, 1.001 as unknown as bigint),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}price": Invalid input: expected bigint, received number`,
			);
		});

		test("too big", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, 2n ** 63n),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}price": Price should be less than 2^63`,
			);
		});
	});
};

export const verifyQuantity = <T>(
	runProcedure: (context: UnauthorizedContext, quantity: number) => Promise<T>,
	prefix: string,
) => {
	describe("quantity", () => {
		test("negative", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, -1),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}quantity": Quantity should be greater than 0`,
			);
		});

		test("zero", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, 0),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}quantity": Quantity should be non-zero`,
			);
		});

		test("fraction precision", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, 1.000001),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}quantity": Quantity should have at maximum 5 decimals`,
			);
		});

		test("too big", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, 10 ** 9 + 1),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}quantity": Quantity should be less than 1 billion`,
			);
		});
	});
};

export const verifyReceiptItemId = <T>(
	runProcedure: (
		context: UnauthorizedContext,
		receiptItemId: ReceiptItemId,
	) => Promise<T>,
	prefix: string,
) => {
	describe("id", () => {
		test("invalid", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const context = createAuthContext(ctx, sessionId);
			await expectTRPCError(
				() => runProcedure(context, "not-a-valid-uuid"),
				"BAD_REQUEST",
				`Zod error\n\nAt "${prefix}id": Invalid UUID`,
			);
		});
	});
};
