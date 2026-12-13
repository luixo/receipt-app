import type { Database } from "~db/database";

export const up = (db: Database) =>
	db.schema
		.alterTable("receiptItems")
		.alterColumn("quantity", (column) => column.setDataType("numeric(20, 5)"))
		.execute();

export const down = (db: Database) =>
	db.schema
		.alterTable("receiptItems")
		.alterColumn("quantity", (column) => column.setDataType("numeric(19, 4)"))
		.execute();
