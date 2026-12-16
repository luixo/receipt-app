import type { Database } from "~db/database";
import { DEBT_OPERATIONS } from "~db/migration/consts";

export const up = (db: Database) =>
	db.schema
		.createTable(DEBT_OPERATIONS.TABLE_NAME)
		.addColumn("ownerUserId", "uuid", (column) =>
			column
				.notNull()
				.references("users.id")
				.onDelete("cascade")
				.onUpdate("cascade"),
		)
		.addColumn("id", "uuid", (column) => column.notNull())
		.addColumn("requestHash", "text", (column) => column.notNull())
		.addPrimaryKeyConstraint(DEBT_OPERATIONS.CONSTRAINTS.PRIMARY_KEY, [
			"ownerUserId",
			"id",
		])
		.execute();

export const down = (db: Database) =>
	db.schema.dropTable(DEBT_OPERATIONS.TABLE_NAME).execute();
