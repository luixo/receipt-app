import type { Database } from "~db/database";
import { BOT_LINKS } from "~db/migration/consts";

export const up = async (db: Database) => {
	await db.schema
		.alterTable("users")
		.alterColumn("passwordHash", (column) => column.dropNotNull())
		.dropColumn("passwordSalt")
		.execute();
	await db
		.updateTable("users")
		.set({ passwordHash: null })
		.where("passwordHash", "not like", "$argon2id$%")
		.execute();

	const resetUsers = db
		.selectFrom("users")
		.select("id")
		.where("passwordHash", "is", null);
	for (const table of [
		"sessions",
		BOT_LINKS.TABLE_NAME,
		"resetPasswordIntentions",
	] as const) {
		await db.deleteFrom(table).where("userId", "in", resetUsers).execute();
	}
};

export const down = async (db: Database) => {
	// Only the schema can be restored. An empty hash cannot authenticate.
	await db
		.updateTable("users")
		.set({ passwordHash: "" })
		.where("passwordHash", "is", null)
		.execute();
	await db.schema
		.alterTable("users")
		.alterColumn("passwordHash", (column) => column.setNotNull())
		.addColumn("passwordSalt", "varchar(255)", (column) =>
			column.notNull().defaultTo(""),
		)
		.execute();
	await db.schema
		.alterTable("users")
		.alterColumn("passwordSalt", (column) => column.dropDefault())
		.execute();
};
