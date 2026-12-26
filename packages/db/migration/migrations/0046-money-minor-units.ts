import { sql } from "kysely";

import type { Database } from "~db/database";
import { DEBTS, RECEIPT_ITEMS } from "~db/migration/consts";

const columns = [
	[RECEIPT_ITEMS.TABLE_NAME, "price", "priceMinor"],
	[DEBTS.TABLE_NAME, "amount", "amountMinor"],
] as const;

export const up = async (db: Database) => {
	for (const [table, column] of columns) {
		const value = sql.ref(column);
		const fractional = await db
			.selectFrom(table)
			.select("id")
			.where(value, "!=", sql`trunc(${value}, 2)`)
			.limit(1)
			.executeTakeFirst();
		if (fractional) {
			throw new Error("Cannot migrate fractional minor units.");
		}
	}
	for (const [table, column, minor] of columns) {
		await db.schema
			.alterTable(table)
			.alterColumn(column, (col) =>
				col.setDataType(sql`bigint using ${sql.ref(column)} * 100`),
			)
			.execute();
		await db.schema.alterTable(table).renameColumn(column, minor).execute();
	}
};

export const down = async (db: Database) => {
	for (const [table, column, minor] of columns) {
		await db.schema
			.alterTable(table)
			.alterColumn(minor, (col) =>
				col.setDataType(sql`numeric(19,4) using ${sql.ref(minor)} / 100.0`),
			)
			.execute();
		await db.schema.alterTable(table).renameColumn(minor, column).execute();
	}
};
