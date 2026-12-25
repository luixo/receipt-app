import { assert, describe, expect } from "vitest";

import { PRETEND_USER_STORE_NAME } from "~app/utils/store/pretend-user";
import {
	createAuthContext,
	createBotContext,
} from "~tests/backend/utils/context";
import {
	insertBotLink,
	insertConnectedPeers,
	insertDebt,
	insertPeer,
	insertReceipt,
	insertReceiptItem,
	insertReceiptItemConsumer,
	insertReceiptItemPayer,
	insertReceiptParticipant,
	insertReceiptPayer,
	insertUser,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import {
	expectTRPCError,
	expectUnauthorizedError,
} from "~tests/backend/utils/expect";
import { test } from "~tests/backend/utils/test";
import { t } from "~web/handlers/trpc";
import { env } from "~web/utils/env";
import { getBotLinkHeaders } from "~web/utils/server/bot";

import { procedure } from "./export";

const createCaller = t.createCallerFactory(t.router({ procedure }));

describe("receipts.export", () => {
	describe("input verification", () => {
		expectUnauthorizedError((ctx) => createCaller(ctx).procedure());

		test("rejects a linked bot", async ({ ctx }) => {
			const { id } = await insertUser(ctx);
			const link = {
				botType: "telegram",
				botIdentification: "7",
				userId: id,
			} as const;
			await insertBotLink(ctx, link);
			const caller = createCaller(
				createBotContext(ctx, {
					reqHeaders: getBotLinkHeaders(env.BOT_AUTH_TOKEN, link),
				}),
			);
			await expectTRPCError(
				() => caller.procedure(),
				"FORBIDDEN",
				"Sign in to your own account to export receipts.",
			);
		});

		test("rejects impersonation", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx, {
				user: { role: "admin" },
			});
			const { email } = await insertUser(ctx);
			const caller = createCaller(
				createAuthContext(ctx, sessionId, {
					reqHeaders: {
						cookie: `${PRETEND_USER_STORE_NAME}=${JSON.stringify({ email })}`,
					},
				}),
			);
			await expectTRPCError(
				() => caller.procedure(),
				"FORBIDDEN",
				"Sign in to your own account to export receipts.",
			);
		});
	});

	describe("functionality", () => {
		test("includes headers for an empty account", async ({ ctx }) => {
			const { sessionId } = await insertUserWithSession(ctx);
			const zip = await createCaller(
				createAuthContext(ctx, sessionId),
			).procedure();
			const files = await new globalThis.Bun.Archive(zip).files();
			expect([...files.keys()].toSorted()).toStrictEqual([
				"debts.csv",
				"items.csv",
				"participants.csv",
				"receipts.csv",
				"shares.csv",
			]);
			for (const file of files.values()) {
				await expect(file.text()).resolves.toMatch(/^[a-z_,]+\r\n$/);
			}
		});

		test("exports only owned data with safe spreadsheet text and precise amounts", async ({
			ctx,
		}) => {
			const { userId, sessionId } = await insertUserWithSession(ctx);
			const peer = await insertPeer(ctx, userId, { name: "@Alex" });
			const receipt = await insertReceipt(ctx, userId, {
				name: 'Кафе, "A"',
				currencyCode: "USD",
			});
			await insertReceiptParticipant(ctx, receipt.id, peer.id);
			await insertReceiptPayer(ctx, receipt.id, peer.id);
			const item = await insertReceiptItem(ctx, receipt.id, {
				name: " =1+1",
				price: 4.25,
				quantity: 2,
			});
			await insertReceiptItemConsumer(ctx, item.id, peer.id);
			await insertReceiptItemPayer(ctx, item.id, peer.id);
			await insertDebt(ctx, userId, peer.id, {
				receiptId: receipt.id,
				note: "first\nsecond",
				amount: -8.5,
			});
			await insertDebt(ctx, userId, peer.id, { note: "+formula" });

			// Verify unrelated data doesn't affect the result.
			const other = await insertUser(ctx);
			const foreign = await insertReceipt(ctx, other.id);
			const [foreignPeer] = await insertConnectedPeers(ctx, [other.id, userId]);
			await insertReceiptParticipant(ctx, foreign.id, foreignPeer.id);
			await insertReceiptItem(ctx, foreign.id);
			await insertReceiptPayer(ctx, foreign.id, foreignPeer.id);
			await insertDebt(ctx, other.id, foreignPeer.id, {
				receiptId: foreign.id,
			});

			const zip = await createCaller(
				createAuthContext(ctx, sessionId),
			).procedure();
			const files = await new globalThis.Bun.Archive(zip).files();
			const read = async (name: string) => {
				const file = files.get(`${name}.csv`);
				assert(file);
				const contents = await file.text();
				expect(contents).not.toContain(foreign.id);
				return contents;
			};
			await expect(read("receipts")).resolves.toContain(
				'"Кафе, ""A""","2020-01-01","USD"',
			);
			const items = await read("items");
			expect(items).toContain(`"${item.id}","' =1+1","4.2500","2.00000"`);
			expect(items.split("\r\n")).toHaveLength(3);
			await expect(read("participants")).resolves.toContain(
				`"${peer.id}","'@Alex","viewer"`,
			);
			const shares = await read("shares");
			expect(shares).toContain(`"${receipt.id}","","${peer.id}","payer"`);
			expect(shares).toContain(`"${item.id}","${peer.id}","consumer"`);
			expect(shares).toContain(`"${item.id}","${peer.id}","payer"`);
			const debts = await read("debts");
			expect(debts).toContain('"-8.5000"');
			expect(debts).toContain('"first\nsecond"');
			expect(debts).toContain(`"'+formula"`);
		});
	});
});
