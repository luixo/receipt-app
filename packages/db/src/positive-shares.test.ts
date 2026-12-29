import { describe, expect } from "vitest";

import { down, up } from "~db/migration/migrations/0048-positive-shares";
import {
	assertDatabase,
	insertReceipt,
	insertReceiptItem,
	insertReceiptItemConsumer,
	insertReceiptItemPayer,
	insertReceiptParticipant,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import { test } from "~tests/backend/utils/test";

describe("0048-positive-shares", () => {
	test("preserves old shares but rejects new writes that round to zero", async ({
		ctx,
	}) => {
		const db = assertDatabase(ctx);
		const { userId, peerId } = await insertUserWithSession(ctx);
		const receipt = await insertReceipt(ctx, userId);
		await insertReceiptParticipant(ctx, receipt.id, peerId);
		const legacy = await insertReceiptItem(ctx, receipt.id);
		const current = await insertReceiptItem(ctx, receipt.id);
		await down(db);
		await insertReceiptItemPayer(ctx, legacy.id, peerId, { part: 0 });
		await up(db);
		await expect(
			db
				.selectFrom("receiptItemPayers")
				.select("part")
				.executeTakeFirstOrThrow(),
		).resolves.toMatchObject({ part: "0.00000" });
		for (const insert of [insertReceiptItemPayer, insertReceiptItemConsumer]) {
			await expect(
				insert(ctx, current.id, peerId, { part: 1e-21 }),
			).rejects.toThrow(/part:positive/);
			await expect(
				insert(ctx, current.id, peerId, { part: 0.00001 }),
			).resolves.toMatchObject({ part: "0.00001" });
		}
	});
});
