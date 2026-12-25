import { faker } from "@faker-js/faker";
import { TRPCError } from "@trpc/server";
import { describe, expect } from "vitest";

import { AUTH_COOKIE } from "~app/utils/auth";
import { createAuthContext, createContext } from "~tests/backend/utils/context";
import {
	insertConnectedPeers,
	insertPeer,
	insertReceipt,
	insertReceiptParticipant,
	insertUser,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import {
	expectDatabaseDiffSnapshot,
	expectTRPCError,
	expectUnauthorizedError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";
import { runInBand } from "~web/handlers/utils.test";
import { UUID_REGEX } from "~web/handlers/validation";

import { procedure } from "./add";
import {
	getValidReceiptItem,
	verifyName,
	verifyPrice,
	verifyQuantity,
} from "./utils.test";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("receiptItems.add", () => {
	describe("input verification", () => {
		test("rejects stale prices", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id } = await insertReceipt(ctx, userId, { currencyCode: "JPY" });
			await expectTRPCError(
				() =>
					createCaller(createAuthContext(ctx, sessionId)).procedure(
						getValidReceiptItem(id),
					),
				"CONFLICT",
				`Currency changed on receipt "${id}". Reload before adding a price.`,
			);
		});
		expectUnauthorizedError((context) =>
			createCaller(context).procedure(getValidReceiptItem()),
		);

		verifyName(
			(context, name) =>
				createCaller(context).procedure({ ...getValidReceiptItem(), name }),
			"",
		);

		verifyPrice(
			(context, price) =>
				createCaller(context).procedure({ ...getValidReceiptItem(), price }),
			"",
		);

		verifyQuantity(
			(context, quantity) =>
				createCaller(context).procedure({ ...getValidReceiptItem(), quantity }),
			"",
		);

		test("receipt does not exist", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const caller = createCaller(createAuthContext(ctx, sessionId));
			await insertReceipt(ctx, userId);
			const fakeReceiptId = faker.string.uuid();
			await expectTRPCError(
				() => caller.procedure(getValidReceiptItem(fakeReceiptId)),
				"NOT_FOUND",
				`Receipt "${fakeReceiptId}" does not exist.`,
			);
		});

		test("receipt is not owned by an  user", async ({ ctx }) => {
			const { sessionId, userId, user } = await insertUserWithSession(ctx);
			await insertReceipt(ctx, userId);

			const { id: foreignUserId } = await insertUser(ctx);
			const { id: foreignReceiptId } = await insertReceipt(ctx, foreignUserId);

			const caller = createCaller(createAuthContext(ctx, sessionId));
			await expectTRPCError(
				() => caller.procedure(getValidReceiptItem(foreignReceiptId)),
				"FORBIDDEN",
				`Receipt "${foreignReceiptId}" is not allowed to be modified by "${user.email}"`,
			);
		});

		test("another editor cannot grant access to a one-way connection", async ({
			ctx,
		}) => {
			const { sessionId, userId, user } = await insertUserWithSession(ctx);
			const owner = await insertUser(ctx);
			const receipt = await insertReceipt(ctx, owner.id);
			const pending = await insertPeer(ctx, owner.id, {
				connectedUserId: userId,
			});
			await insertReceiptParticipant(ctx, receipt.id, owner.peerId);
			await insertReceiptParticipant(ctx, receipt.id, pending.id, {
				role: "editor",
			});
			await expectTRPCError(
				() =>
					createCaller(createAuthContext(ctx, sessionId)).procedure(
						getValidReceiptItem(receipt.id),
					),
				"FORBIDDEN",
				`Receipt "${receipt.id}" is not allowed to be modified by "${user.email}"`,
			);
		});

		test("receipt role is lower than editor", async ({ ctx }) => {
			const { sessionId, userId, user } = await insertUserWithSession(ctx);
			await insertReceipt(ctx, userId);

			const { id: foreignUserId, peerId: ownerPeerId } = await insertUser(ctx);
			const [{ id: foreignToSelfPeerId }] = await insertConnectedPeers(ctx, [
				foreignUserId,
				userId,
			]);
			const { id: foreignReceiptId } = await insertReceipt(ctx, foreignUserId);
			await insertReceiptParticipant(ctx, foreignReceiptId, ownerPeerId);
			await insertReceiptParticipant(
				ctx,
				foreignReceiptId,
				foreignToSelfPeerId,
				{ role: "viewer" },
			);

			const caller = createCaller(createAuthContext(ctx, sessionId));
			await expectTRPCError(
				() => caller.procedure(getValidReceiptItem(foreignReceiptId)),
				"FORBIDDEN",
				`Receipt "${foreignReceiptId}" is not allowed to be modified by "${user.email}" with role "viewer"`,
			);
		});

		test("mixed success and fail", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);

			const { id: receiptId, currencyCode } = await insertReceipt(ctx, userId);
			const fakeReceiptId = faker.string.uuid();

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const results = await expectDatabaseDiffSnapshot(ctx, () =>
				runInBand([
					() => caller.procedure(getValidReceiptItem(receiptId, currencyCode)),
					() =>
						caller
							.procedure(getValidReceiptItem(fakeReceiptId))
							.catch((error) => error),
				]),
			);

			expect(results[0]).toStrictEqual<(typeof results)[0]>({
				id: results[0].id,
				createdAt: Temporal.Now.zonedDateTimeISO(),
			});
			expect(results[1]).toBeInstanceOf(TRPCError);
		});
	});

	describe("functionality", () => {
		test("identical requests add distinct items in one insert", async ({
			ctx,
		}) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id, currencyCode } = await insertReceipt(ctx, userId);
			// Verify unrelated data doesn't affect the result
			await insertReceipt(ctx, userId);
			const item = getValidReceiptItem(id, currencyCode);
			const add = () =>
				createCaller(
					createContext(ctx, {
						reqHeaders: { cookie: `${AUTH_COOKIE}=${sessionId}` },
					}),
				).procedure(item);

			const results = await expectDatabaseDiffSnapshot(ctx, () =>
				Promise.all([add(), add(), add()]),
			);
			expect(new Set(results.map((result) => result.id)).size).toBe(3);
		});

		test("items are added", async ({ ctx }) => {
			const { sessionId, userId } = await insertUserWithSession(ctx);
			const { id: foreignUserId } = await insertUser(ctx);
			const [{ id: foreignToSelfPeerId }] = await insertConnectedPeers(ctx, [
				foreignUserId,
				userId,
			]);

			const { id: receiptId, currencyCode } = await insertReceipt(ctx, userId);
			const { id: foreignReceiptId, currencyCode: foreignCurrency } =
				await insertReceipt(ctx, foreignUserId);
			const viewer = await insertPeer(ctx, foreignUserId);
			await insertReceiptParticipant(ctx, foreignReceiptId, viewer.id, {
				role: "viewer",
			});
			await insertReceiptParticipant(
				ctx,
				foreignReceiptId,
				foreignToSelfPeerId,
				{ role: "editor" },
			);

			// Verify unrelated data doesn't affect the result
			await insertReceipt(ctx, userId);
			await insertReceipt(ctx, foreignUserId);

			const caller = createCaller(createAuthContext(ctx, sessionId));
			const results = await expectDatabaseDiffSnapshot(ctx, () =>
				runInBand([
					() => caller.procedure(getValidReceiptItem(receiptId, currencyCode)),
					() => caller.procedure(getValidReceiptItem(receiptId, currencyCode)),
					() =>
						caller.procedure(
							getValidReceiptItem(foreignReceiptId, foreignCurrency),
						),
				]),
			);
			for (const result of results) {
				expect(result.id).toMatch(UUID_REGEX);
			}
			expect(results).toStrictEqual<typeof results>([
				{
					id: results[0].id,
					createdAt: Temporal.Now.zonedDateTimeISO(),
				},
				{
					id: results[1].id,
					createdAt: Temporal.Now.zonedDateTimeISO(),
				},
				{
					id: results[2].id,
					createdAt: Temporal.Now.zonedDateTimeISO(),
				},
			]);
		});
	});
});
