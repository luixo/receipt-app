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
	const receipt = await insertReceipt(ctx, userId, { currencyCode: "USD" });
	await insertReceiptItem(ctx, receipt.id, { price: 1234n });
	const debt = await insertDebt(ctx, userId, peer.id, {
		currencyCode: "EUR",
		amount: -90_071_992_547_409_913n,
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
	expect(result.amountMinor).toBe(debt.amount);
	expect(result.updatedAt.equals(debt.updatedAt)).toBe(true);
});

test("incompatible data aborts the entire table conversion", async ({
	ctx,
}) => {
	const db = assertDatabase(ctx);
	const user = await insertUser(ctx);
	await insertReceipt(ctx, user.id, { currencyCode: "USD" });
	await expect(
		db.transaction().execute(async (tx) => {
			await down(tx);
			await sql`UPDATE "receiptItems" SET price = 1.001`.execute(tx);
			await up(tx);
		}),
	).rejects.toThrow("Cannot migrate fractional minor units.");
	await insertReceipt(ctx, user.id, { currencyCode: "JPY" });
	await expect(db.transaction().execute(down)).rejects.toThrow(
		'Cannot migrate "JPY"',
	);
});
