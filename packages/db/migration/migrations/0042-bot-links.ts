import { sql } from "kysely";

import type { Database } from "~db/database";
import { BOT_LINKS } from "~db/migration/consts";

export const up = async (db: Database) => {
	await db.schema.createType("botType").asEnum(["telegram"]).execute();
	await db.schema
		.createTable(BOT_LINKS.TABLE_NAME)
		.addColumn("userId", "uuid", (cb) =>
			cb
				.notNull()
				.references("users.id")
				.onUpdate("cascade")
				.onDelete("cascade"),
		)
		.addColumn("botType", sql`"botType"`, (cb) => cb.notNull())
		.addColumn("botIdentification", "text", (cb) => cb.notNull())
		.addPrimaryKeyConstraint(BOT_LINKS.CONSTRAINTS.IDENTITY, [
			"botType",
			"botIdentification",
		])
		.execute();
	await db.schema
		.createIndex(BOT_LINKS.INDEXES.USER_ID)
		.on(BOT_LINKS.TABLE_NAME)
		.column("userId")
		.execute();
};

export const down = async (db: Database) => {
	await db.schema.dropTable(BOT_LINKS.TABLE_NAME).execute();
	await db.schema.dropType("botType").execute();
};
