import { sql } from "kysely";
import { expect } from "vitest";

import { down, up } from "~db/migration/migrations/0046-money-minor-units";
import {
	assertDatabase,
	insertDebt,
	insertPeer,
	insertReceipt,
	insertReceiptItem,
	insertUser,
} from "~tests/backend/utils/data";
import { test } from "~tests/backend/utils/test";

test("money migration preserves signed cents and synchronization timestamps", async ({
	ctx,
}) => {
	const db = assertDatabase(ctx);
	const { id: userId } = await insertUser(ctx);
	const peer = await insertPeer(ctx, userId);
	const receipt = await insertReceipt(ctx, userId);
	await insertReceiptItem(ctx, receipt.id, { price: 12.34 });
	const amountMinor = -90_071_992_547_409_913n;
	const debt = await insertDebt(ctx, userId, peer.id, {
		amountMinor,
	});
	await db.transaction().execute(async (tx) => {
		await down(tx);
		const legacy =
			await sql`SELECT amount::text, price::text FROM debts CROSS JOIN "receiptItems" WHERE price > 0`.execute(
				tx,
			);
		expect(legacy.rows).toStrictEqual([
			{ amount: "-900719925474099.1300", price: "12.3400" },
		]);
		await up(tx);
	});
	const result = await db
		.selectFrom("debts")
		.select(["amountMinor", "updatedAt"])
		.executeTakeFirstOrThrow();
	expect(result.amountMinor).toBe(amountMinor);
	expect(result.updatedAt.equals(debt.updatedAt)).toBe(true);
	const item = await db
		.selectFrom("receiptItems")
		.select("priceMinor")
		.where("receiptId", "=", receipt.id)
		.where("priceMinor", ">", 0n)
		.executeTakeFirstOrThrow();
	expect(item.priceMinor).toBe(1234n);
});

test("fractional hundredths abort conversion of both tables", async ({
	ctx,
}) => {
	const db = assertDatabase(ctx);
	const user = await insertUser(ctx);
	const peer = await insertPeer(ctx, user.id);
	await insertDebt(ctx, user.id, peer.id, { amount: -1.23 });
	await insertReceipt(ctx, user.id);
	for (const update of [
		sql`UPDATE "receiptItems" SET price = 1.001`,
		sql`UPDATE debts SET amount = -1.001`,
	]) {
		await expect(
			db.transaction().execute(async (tx) => {
				await down(tx);
				await update.execute(tx);
				await up(tx);
			}),
		).rejects.toThrow("Cannot migrate fractional minor units.");
	}
	const result = await db
		.selectFrom("debts")
		.select("amountMinor")
		.executeTakeFirstOrThrow();
	expect(result.amountMinor).toBe(-123n);
});
