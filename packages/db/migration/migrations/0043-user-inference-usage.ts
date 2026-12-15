import type { Database } from "~db/database";
import { CURRENT_TIMESTAMP, USER_INREFENCE_USAGE } from "~db/migration/consts";

export const up = (db: Database) =>
	db.schema
		.createTable(USER_INREFENCE_USAGE.TABLE_NAME)
		.addColumn("userId", "uuid", (cb) =>
			cb
				.primaryKey()
				.references("users.id")
				.onUpdate("cascade")
				.onDelete("cascade"),
		)
		.addColumn("spent", "numeric(19, 5)", (cb) => cb.notNull().defaultTo(0))
		.addColumn("limit", "numeric(19, 5)")
		.addColumn("lastBatchId", "uuid")
		.addColumn("lastResetAt", "timestamptz", (cb) =>
			cb.notNull().defaultTo(CURRENT_TIMESTAMP),
		)
		.execute();

export const down = (db: Database) =>
	db.schema.dropTable(USER_INREFENCE_USAGE.TABLE_NAME).execute();
