import { expressionBuilder, sql } from "kysely";
import { keys } from "remeda";

import type { Database } from "~db/database";
import { DEBTS, RECEIPT_ITEMS } from "~db/migration/consts";
import digits from "~utils/iso-4217-2026-09.json";

const codesByPrecision = Map.groupBy(keys(digits), (code) => digits[code]);

const migrate = async (db: Database, direction: "up" | "down") => {
	for (const [table, column] of [
		[DEBTS, "amount"],
		[RECEIPT_ITEMS, "price"],
	] as const) {
		const name = sql.table(table.TABLE_NAME);
		const trigger = sql.id(table.TRIGGERS.UPDATE_TIMESTAMP);
		const rows = db.selectFrom(table.TABLE_NAME).select("id");
		const eb = expressionBuilder(rows);
		await sql`ALTER TABLE ${name} DISABLE TRIGGER ${trigger}`.execute(db);
		for (const [precision, codes] of codesByPrecision) {
			const where =
				column === "amount"
					? eb("currencyCode", "in", codes)
					: eb(
							"receiptId",
							"in",
							db
								.selectFrom("receipts")
								.select("id")
								.where("currencyCode", "in", codes),
						);
			const delta = (direction === "up" ? 1 : -1) * (precision - 2);
			const factor = 10n ** BigInt(Math.abs(delta));
			await db
				.updateTable(table.TABLE_NAME)
				.set(column, eb(column, delta < 0 ? "/" : "*", factor))
				.where(where)
				.execute();
		}
		await sql`ALTER TABLE ${name} ENABLE TRIGGER ${trigger}`.execute(db);
	}
};

export const up = (db: Database) => migrate(db, "up");
export const down = (db: Database) => migrate(db, "down");
