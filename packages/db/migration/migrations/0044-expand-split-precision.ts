import type { Database } from "~db/database";
import {
	RECEIPT_ITEM_CONSUMERS,
	RECEIPT_ITEM_PAYERS,
} from "~db/migration/consts";

export const up = async (db: Database) => {
	await db.schema
		.alterTable(RECEIPT_ITEM_CONSUMERS.TABLE_NAME)
		.alterColumn("part", (column) => column.setDataType("numeric(15, 5)"))
		.execute();
	await db.schema
		.alterTable(RECEIPT_ITEM_PAYERS.TABLE_NAME)
		.alterColumn("part", (column) => column.setDataType("numeric(15, 5)"))
		.execute();
};

export const down = async (db: Database) => {
	await db.schema
		.alterTable(RECEIPT_ITEM_PAYERS.TABLE_NAME)
		.alterColumn("part", (column) => column.setDataType("numeric(5, 2)"))
		.execute();
	await db.schema
		.alterTable(RECEIPT_ITEM_CONSUMERS.TABLE_NAME)
		.alterColumn("part", (column) => column.setDataType("numeric(5, 2)"))
		.execute();
};
