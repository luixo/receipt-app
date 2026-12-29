import { assert, describe, expect } from "vitest";

import {
	insertReceipt,
	insertReceiptItem,
	insertReceiptItemConsumer,
	insertReceiptItemPayer,
	insertReceiptParticipant,
	insertUserWithSession,
} from "~tests/backend/utils/data";
import { test } from "~tests/backend/utils/test";

describe("share membership", () => {
	test("each insert requires membership in the item's receipt and locks it until commit", async ({
		ctx,
	}) => {
		const { userId, peerId } = await insertUserWithSession(ctx);
		const receipt = await insertReceipt(ctx, userId);
		const other = await insertReceipt(ctx, userId);
		const item = await insertReceiptItem(ctx, receipt.id);
		await insertReceiptParticipant(ctx, other.id, peerId);
		const { database } = ctx;
		assert(database);
		const db = database.instance;
		const inserts = [insertReceiptItemPayer, insertReceiptItemConsumer];
		for (const insert of inserts) {
			await expect(insert(ctx, item.id, peerId)).rejects.toThrow(
				"Share requires a receipt participant",
			);
		}

		await insertReceiptParticipant(ctx, receipt.id, peerId);
		for (const insert of inserts) {
			await db.transaction().execute(async (tx) => {
				await insert(
					{ ...ctx, database: { ...database, instance: tx } },
					item.id,
					peerId,
				);
				// Use another connection, so the check cannot acquire its own lock.
				await expect(
					db
						.selectFrom("receiptParticipants")
						.select("peerId")
						.where("receiptId", "=", receipt.id)
						.forUpdate()
						.noWait()
						.execute(),
				).rejects.toThrow(/could not obtain lock/);
			});
		}
	});
});
