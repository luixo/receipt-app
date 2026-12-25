import { sql } from "kysely";

import type { Database } from "~db/database";
import { DEBTS, RECEIPTS, RECEIPT_ITEMS } from "~db/migration/consts";
import { currencyDigits, isCurrencyCode } from "~utils/currencies-2026-09";

const columns = [
	[RECEIPT_ITEMS.TABLE_NAME, "price", "priceMinor"],
	[DEBTS.TABLE_NAME, "amount", "amountMinor"],
] as const;

// The legacy app only supports two-decimal currencies, including on rollback.
const checkCurrencies = async (db: Database) => {
	const tables = [
		RECEIPTS.TABLE_NAME,
		RECEIPT_ITEMS.TABLE_NAME,
		DEBTS.TABLE_NAME,
	];
	await sql`LOCK TABLE ${sql.join(tables.map((table) => sql.table(table)))} IN ACCESS EXCLUSIVE MODE`.execute(
		db,
	);
	const currencies = await db
		.selectFrom(RECEIPTS.TABLE_NAME)
		.select("currencyCode")
		.union(db.selectFrom(DEBTS.TABLE_NAME).select("currencyCode"))
		.execute();
	for (const { currencyCode } of currencies) {
		if (!isCurrencyCode(currencyCode) || currencyDigits(currencyCode) !== 2) {
			throw new Error(
				`Cannot migrate "${currencyCode}" as a two-decimal currency.`,
			);
		}
	}
};

export const up = async (db: Database) => {
	await checkCurrencies(db);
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
	await checkCurrencies(db);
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
